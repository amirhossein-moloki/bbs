use serde::{Deserialize, Deserializer};

/// Distinguishes `null` (→ `Some(None)`) from a missing field (→ `None`)
/// for `Option<Option<T>>` body fields, so a JSON `null` can clear a value.
pub mod double_option {
    use super::{Deserialize, Deserializer};

    pub fn deserialize<'de, T, D>(deserializer: D) -> Result<Option<T>, D::Error>
    where
        T: Deserialize<'de>,
        D: Deserializer<'de>,
    {
        Deserialize::deserialize(deserializer).map(Some)
    }
}
