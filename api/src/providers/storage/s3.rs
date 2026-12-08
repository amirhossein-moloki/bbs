use std::time::Duration;

use async_trait::async_trait;
use chrono::Utc;
use hmac::{Hmac, Mac};
use reqwest::Client;
use sha2::{Digest, Sha256};
use url::Url;

use super::{is_safe_key, Bucket, StorageError, StorageProvider};
use crate::config::Config;

type HmacSha256 = Hmac<Sha256>;

const SERVICE: &str = "s3";
const ALGORITHM: &str = "AWS4-HMAC-SHA256";

pub struct S3Storage {
    client: Client,
    endpoint: Url,
    host: String,
    region: String,
    access_key: String,
    secret_key: String,
    bucket_public: String,
    bucket_private: String,
    public_base: String,
    signed_url_ttl_seconds: u64,
}

impl S3Storage {
    pub fn new(config: &Config) -> Self {
        let endpoint = Url::parse(&config.s3_endpoint).expect("S3_ENDPOINT must be a valid URL");
        let host = match endpoint.port() {
            Some(port) => format!("{}:{port}", endpoint.host_str().unwrap_or("localhost")),
            None => endpoint.host_str().unwrap_or("localhost").to_string(),
        };
        let client = Client::builder()
            .timeout(Duration::from_secs(20))
            .build()
            .expect("failed to build the S3 HTTP client");
        Self {
            client,
            endpoint,
            host,
            region: config.s3_region.clone(),
            access_key: config.s3_access_key.clone(),
            secret_key: config.s3_secret_key.clone(),
            bucket_public: config.s3_bucket_public.clone(),
            bucket_private: config.s3_bucket_private.clone(),
            public_base: config.s3_public_base_url.trim_end_matches('/').to_string(),
            signed_url_ttl_seconds: config.s3_signed_url_ttl_seconds,
        }
    }

    fn bucket(&self, bucket: Bucket) -> &str {
        match bucket {
            Bucket::Public => &self.bucket_public,
            Bucket::Private => &self.bucket_private,
        }
    }

    fn object_url(&self, bucket: Bucket, key: &str) -> String {
        let base = self.endpoint.as_str().trim_end_matches('/');
        format!("{base}/{}/{}", self.bucket(bucket), encode_path(key))
    }

    fn sign(
        &self,
        method: &str,
        canonical_uri: &str,
        canonical_query: &str,
        extra_headers: &[(&str, &str)],
        payload_hash: &str,
        now: &chrono::DateTime<Utc>,
    ) -> (String, String, String) {
        let amz_date = now.format("%Y%m%dT%H%M%SZ").to_string();
        let date = now.format("%Y%m%d").to_string();

        let mut headers: Vec<(&str, String)> = vec![
            ("host", self.host.clone()),
            ("x-amz-content-sha256", payload_hash.to_string()),
            ("x-amz-date", amz_date.clone()),
        ];
        for (name, value) in extra_headers {
            headers.push((name, (*value).to_string()));
        }
        headers.sort_by(|a, b| a.0.cmp(b.0));
        let signed_headers = headers
            .iter()
            .map(|(name, _)| *name)
            .collect::<Vec<_>>()
            .join(";");
        let canonical_headers = headers
            .iter()
            .map(|(name, value)| format!("{name}:{}\n", value.trim()))
            .collect::<String>();

        let canonical_request = format!(
            "{method}\n{canonical_uri}\n{canonical_query}\n{canonical_headers}\n{signed_headers}\n{payload_hash}"
        );
        let scope = format!("{date}/{}/{SERVICE}/aws4_request", self.region);
        let string_to_sign = format!(
            "{ALGORITHM}\n{amz_date}\n{scope}\n{}",
            hex_sha256(canonical_request.as_bytes())
        );

        let mut key = hmac_bytes(
            format!("AWS4{}", self.secret_key).as_bytes(),
            date.as_bytes(),
        );
        key = hmac_bytes(&key, self.region.as_bytes());
        key = hmac_bytes(&key, SERVICE.as_bytes());
        key = hmac_bytes(&key, b"aws4_request");
        let signature = hex::encode(hmac_bytes(&key, string_to_sign.as_bytes()));

        let authorization = format!(
            "{ALGORITHM} Credential={}/{}, SignedHeaders={}, Signature={}",
            self.access_key, scope, signed_headers, signature
        );
        (amz_date, authorization, signed_headers)
    }

    async fn request(
        &self,
        method: reqwest::Method,
        bucket: Bucket,
        key: Option<&str>,
        body: Option<Vec<u8>>,
        content_type: Option<&str>,
    ) -> Result<reqwest::Response, StorageError> {
        let url = match key {
            Some(key) => self.object_url(bucket, key),
            None => format!(
                "{}/{}",
                self.endpoint.as_str().trim_end_matches('/'),
                self.bucket(bucket)
            ),
        };
        let canonical_uri = match key {
            Some(key) => format!("/{}/{}", self.bucket(bucket), encode_path(key)),
            None => format!("/{}", self.bucket(bucket)),
        };
        let payload = body.clone().unwrap_or_default();
        let payload_hash = hex_sha256(&payload);
        let extra = content_type
            .map(|value| ("content-type", value))
            .into_iter()
            .collect::<Vec<_>>();
        let now = Utc::now();
        let (amz_date, authorization, _) = self.sign(
            method.as_str(),
            &canonical_uri,
            "",
            &extra,
            &payload_hash,
            &now,
        );

        let mut builder = self
            .client
            .request(method, url)
            .header("host", &self.host)
            .header("x-amz-date", amz_date)
            .header("x-amz-content-sha256", payload_hash)
            .header("authorization", authorization);
        if let Some(content_type) = content_type {
            builder = builder.header("content-type", content_type);
        }
        if let Some(bytes) = body {
            builder = builder.body(bytes);
        }
        builder.send().await.map_err(|_| StorageError)
    }
}

#[async_trait]
impl StorageProvider for S3Storage {
    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> Result<(), StorageError> {
        if !is_safe_key(key) {
            return Err(StorageError);
        }
        let response = self
            .request(
                reqwest::Method::PUT,
                bucket,
                Some(key),
                Some(bytes),
                Some(content_type),
            )
            .await?;
        if response.status().is_success() {
            Ok(())
        } else {
            tracing::warn!(status = response.status().as_u16(), "s3 put failed");
            Err(StorageError)
        }
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> Result<(), StorageError> {
        if !is_safe_key(key) {
            return Err(StorageError);
        }
        let response = self
            .request(reqwest::Method::DELETE, bucket, Some(key), None, None)
            .await?;
        if response.status().is_success() || response.status().as_u16() == 404 {
            Ok(())
        } else {
            Err(StorageError)
        }
    }

    fn public_url(&self, key: &str) -> String {
        format!("{}/{}", self.public_base, encode_path(key))
    }

    async fn signed_url(&self, bucket: Bucket, key: &str) -> Result<String, StorageError> {
        if !is_safe_key(key) {
            return Err(StorageError);
        }
        if bucket == Bucket::Public {
            return Ok(self.public_url(key));
        }

        let now = Utc::now();
        let amz_date = now.format("%Y%m%dT%H%M%SZ").to_string();
        let date = now.format("%Y%m%d").to_string();
        let scope = format!("{date}/{}/{SERVICE}/aws4_request", self.region);
        let credential = format!("{}/{}", self.access_key, scope);
        let canonical_uri = format!("/{}/{}", self.bucket(bucket), encode_path(key));
        let canonical_query = format!(
            "X-Amz-Algorithm={ALGORITHM}&X-Amz-Credential={}&X-Amz-Date={amz_date}&X-Amz-Expires={}&X-Amz-SignedHeaders=host",
            percent_encode(&credential),
            self.signed_url_ttl_seconds
        );
        let canonical_request = format!(
            "GET\n{canonical_uri}\n{canonical_query}\nhost:{}\n\nhost\nUNSIGNED-PAYLOAD",
            self.host
        );
        let string_to_sign = format!(
            "{ALGORITHM}\n{amz_date}\n{scope}\n{}",
            hex_sha256(canonical_request.as_bytes())
        );
        let mut signing_key = hmac_bytes(
            format!("AWS4{}", self.secret_key).as_bytes(),
            date.as_bytes(),
        );
        signing_key = hmac_bytes(&signing_key, self.region.as_bytes());
        signing_key = hmac_bytes(&signing_key, SERVICE.as_bytes());
        signing_key = hmac_bytes(&signing_key, b"aws4_request");
        let signature = hex::encode(hmac_bytes(&signing_key, string_to_sign.as_bytes()));

        Ok(format!(
            "{}/{}?{canonical_query}&X-Amz-Signature={signature}",
            self.endpoint.as_str().trim_end_matches('/'),
            canonical_uri.trim_start_matches('/')
        ))
    }

    async fn ensure_ready(&self) -> Result<(), StorageError> {
        for bucket in [Bucket::Public, Bucket::Private] {
            let response = self
                .request(reqwest::Method::HEAD, bucket, None, None, None)
                .await?;
            if response.status().is_success() {
                continue;
            }
            if response.status().as_u16() != 404 {
                tracing::error!(
                    status = response.status().as_u16(),
                    bucket = self.bucket(bucket),
                    "s3 bucket check failed"
                );
                return Err(StorageError);
            }
            let created = self
                .request(reqwest::Method::PUT, bucket, None, None, None)
                .await?;
            if !created.status().is_success() && created.status().as_u16() != 409 {
                tracing::error!(
                    status = created.status().as_u16(),
                    bucket = self.bucket(bucket),
                    "s3 bucket creation failed"
                );
                return Err(StorageError);
            }
        }
        Ok(())
    }

    async fn health(&self) -> bool {
        match self
            .request(reqwest::Method::HEAD, Bucket::Public, None, None, None)
            .await
        {
            Ok(response) => response.status().is_success(),
            Err(_) => false,
        }
    }
}

fn hmac_bytes(key: &[u8], data: &[u8]) -> Vec<u8> {
    let mut mac = HmacSha256::new_from_slice(key).expect("HMAC accepts any key length");
    mac.update(data);
    mac.finalize().into_bytes().to_vec()
}

fn hex_sha256(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

fn encode_path(key: &str) -> String {
    key.split('/')
        .map(percent_encode)
        .collect::<Vec<_>>()
        .join("/")
}

fn percent_encode(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}
