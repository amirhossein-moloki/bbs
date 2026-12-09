pub mod admin_auth;
pub mod admin_users;
pub mod auth;
pub mod books;
pub mod chat;
pub mod health;
pub mod loans;
pub mod me;
pub mod notifications;
pub mod payments;
pub mod reference;
pub mod requests;
pub mod test_support;
pub mod users;
pub mod view;

use std::net::SocketAddr;

use axum::extract::ConnectInfo;
use axum::http::{header, HeaderMap};

use crate::services::auth::ClientMeta;
use crate::state::AppState;
use crate::utils::ip;

pub(crate) fn client_meta(
    state: &AppState,
    headers: &HeaderMap,
    peer: Option<ConnectInfo<SocketAddr>>,
) -> ClientMeta {
    let ip = ip::client_ip(headers, peer.map(|info| info.0), state.config.trust_proxy);
    let user_agent = headers
        .get(header::USER_AGENT)
        .and_then(|value| value.to_str().ok())
        .map(|value| value.chars().take(300).collect());
    ClientMeta {
        user_agent,
        ip_hash: Some(ip::hash_ip(ip, &state.config.jwt_secret)),
    }
}
