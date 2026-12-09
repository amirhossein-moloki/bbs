fn ascii_digit(ch: char) -> Option<char> {
    match ch {
        '0'..='9' => Some(ch),
        '\u{06F0}'..='\u{06F9}' => char::from_u32(ch as u32 - 0x06F0 + u32::from(b'0')),
        '\u{0660}'..='\u{0669}' => char::from_u32(ch as u32 - 0x0660 + u32::from(b'0')),
        _ => None,
    }
}

pub fn normalize(input: &str) -> Option<String> {
    let mut digits = String::with_capacity(14);
    for ch in input.chars() {
        if let Some(digit) = ascii_digit(ch) {
            digits.push(digit);
        } else if ch.is_whitespace() || matches!(ch, '-' | '(' | ')' | '.' | '+') {
            continue;
        } else {
            return None;
        }
    }

    let normalized = if digits.len() == 14 && digits.starts_with("0098") {
        format!("0{}", &digits[4..])
    } else if digits.len() == 12 && digits.starts_with("98") {
        format!("0{}", &digits[2..])
    } else if digits.len() == 10 && digits.starts_with('9') {
        format!("0{digits}")
    } else {
        digits
    };

    if normalized.len() == 11 && normalized.starts_with("09") {
        Some(normalized)
    } else {
        None
    }
}

pub fn search_digits(input: &str) -> Option<String> {
    let mut digits = String::with_capacity(14);
    for ch in input.chars() {
        if let Some(digit) = ascii_digit(ch) {
            digits.push(digit);
        } else if ch.is_whitespace() || matches!(ch, '-' | '(' | ')' | '.' | '+') {
            continue;
        } else {
            return None;
        }
    }
    if digits.is_empty() {
        return None;
    }
    if digits.starts_with("0098") && digits.len() > 4 {
        Some(format!("0{}", &digits[4..]))
    } else if digits.starts_with("98")
        && digits.len() > 2
        && digits.as_bytes().get(2) == Some(&b'9')
    {
        Some(format!("0{}", &digits[2..]))
    } else {
        Some(digits)
    }
}

pub fn mask(phone: &str) -> String {
    if phone.len() == 11 {
        format!("{}***{}", &phone[..4], &phone[7..])
    } else {
        "***".to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_all_supported_forms() {
        for input in [
            "09123456789",
            "9123456789",
            "+989123456789",
            "00989123456789",
            "۰۹۱۲۳۴۵۶۷۸۹",
            "٠٩١٢٣٤٥٦٧٨٩",
            "0912 345 6789",
        ] {
            assert_eq!(normalize(input).as_deref(), Some("09123456789"), "{input}");
        }
    }

    #[test]
    fn rejects_invalid_numbers() {
        for input in [
            "",
            "0912345678",
            "08123456789",
            "091234567890",
            "09123a56789",
            "+98912345678",
        ] {
            assert_eq!(normalize(input), None, "{input}");
        }
    }

    #[test]
    fn masks_phone() {
        assert_eq!(mask("09123456789"), "0912***6789");
        assert_eq!(mask("short"), "***");
    }

    #[test]
    fn extracts_search_digits() {
        assert_eq!(search_digits("۰۹۱۲").as_deref(), Some("0912"));
        assert_eq!(search_digits("+98912").as_deref(), Some("0912"));
        assert_eq!(search_digits("سارا"), None);
    }
}
