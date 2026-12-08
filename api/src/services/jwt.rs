use chrono::Utc;
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::config::Config;
use crate::errors::{AppError, AppResult};
use crate::utils::hmac;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserAccessClaims {
    pub sub: String,
    pub sid: Uuid,
    pub typ: String,
    pub iat: usize,
    pub exp: usize,
    pub ver: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserRefreshClaims {
    pub sub: String,
    pub sid: Uuid,
    pub typ: String,
    pub iat: usize,
    pub exp: usize,
    pub jti: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdminAccessClaims {
    pub sub: String,
    pub sid: Uuid,
    pub typ: String,
    pub arole: String,
    pub iat: usize,
    pub exp: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AdminRefreshClaims {
    pub sub: String,
    pub sid: Uuid,
    pub typ: String,
    pub arole: String,
    pub iat: usize,
    pub exp: usize,
    pub jti: String,
}

#[derive(Clone)]
pub struct JwtService {
    encoding: EncodingKey,
    decoding: DecodingKey,
    access_ttl_seconds: i64,
    refresh_ttl_seconds: i64,
}

impl JwtService {
    pub fn new(config: &Config) -> Self {
        Self {
            encoding: EncodingKey::from_secret(config.jwt_secret.as_bytes()),
            decoding: DecodingKey::from_secret(config.jwt_secret.as_bytes()),
            access_ttl_seconds: config.access_token_ttl_minutes * 60,
            refresh_ttl_seconds: config.refresh_token_ttl_days * 86_400,
        }
    }

    pub fn issue_user_tokens(
        &self,
        user_id: Uuid,
        session_id: Uuid,
        token_version: i32,
    ) -> AppResult<(String, String)> {
        let now = Utc::now().timestamp() as usize;
        let access = UserAccessClaims {
            sub: user_id.to_string(),
            sid: session_id,
            typ: "access".to_string(),
            iat: now,
            exp: now + self.access_ttl_seconds as usize,
            ver: token_version,
        };
        let refresh = UserRefreshClaims {
            sub: user_id.to_string(),
            sid: session_id,
            typ: "refresh".to_string(),
            iat: now,
            exp: now + self.refresh_ttl_seconds as usize,
            jti: Uuid::now_v7().to_string(),
        };
        Ok((self.encode(&access)?, self.encode(&refresh)?))
    }

    pub fn issue_admin_tokens(
        &self,
        admin_id: Uuid,
        session_id: Uuid,
        role: &str,
    ) -> AppResult<(String, String)> {
        let now = Utc::now().timestamp() as usize;
        let access = AdminAccessClaims {
            sub: admin_id.to_string(),
            sid: session_id,
            typ: "admin_access".to_string(),
            arole: role.to_string(),
            iat: now,
            exp: now + self.access_ttl_seconds as usize,
        };
        let refresh = AdminRefreshClaims {
            sub: admin_id.to_string(),
            sid: session_id,
            typ: "admin_refresh".to_string(),
            arole: role.to_string(),
            iat: now,
            exp: now + self.refresh_ttl_seconds as usize,
            jti: Uuid::now_v7().to_string(),
        };
        Ok((self.encode(&access)?, self.encode(&refresh)?))
    }

    pub fn decode_user_access(&self, token: &str) -> AppResult<UserAccessClaims> {
        let claims: UserAccessClaims = self.decode(token)?;
        if claims.typ != "access" {
            return Err(AppError::Unauthorized);
        }
        Ok(claims)
    }

    pub fn decode_user_refresh(&self, token: &str) -> AppResult<UserRefreshClaims> {
        let claims: UserRefreshClaims = self.decode(token)?;
        if claims.typ != "refresh" {
            return Err(AppError::Unauthorized);
        }
        Ok(claims)
    }

    pub fn decode_admin_access(&self, token: &str) -> AppResult<AdminAccessClaims> {
        let claims: AdminAccessClaims = self.decode(token)?;
        if claims.typ != "admin_access" {
            return Err(AppError::Unauthorized);
        }
        Ok(claims)
    }

    pub fn decode_admin_refresh(&self, token: &str) -> AppResult<AdminRefreshClaims> {
        let claims: AdminRefreshClaims = self.decode(token)?;
        if claims.typ != "admin_refresh" {
            return Err(AppError::Unauthorized);
        }
        Ok(claims)
    }

    fn encode<T: Serialize>(&self, claims: &T) -> AppResult<String> {
        encode(&Header::new(Algorithm::HS256), claims, &self.encoding)
            .map_err(|_| AppError::Internal)
    }

    fn decode<T: for<'de> Deserialize<'de>>(&self, token: &str) -> AppResult<T> {
        let validation = Validation::new(Algorithm::HS256);
        decode::<T>(token, &self.decoding, &validation)
            .map(|data| data.claims)
            .map_err(|_| AppError::Unauthorized)
    }
}

pub fn refresh_hash(token: &str) -> String {
    hmac::sha256_hex(token)
}
