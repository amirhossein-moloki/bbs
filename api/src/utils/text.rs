pub fn display(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn normalize(value: &str) -> String {
    let mapped = value
        .chars()
        .filter(|c| !is_diacritic(*c))
        .map(|c| match c {
            'ي' => 'ی',
            'ك' => 'ک',
            'ۀ' => 'ه',
            'ة' => 'ه',
            'أ' | 'إ' | 'آ' => 'ا',
            'ؤ' => 'و',
            'ئ' => 'ی',
            '\u{200c}' | '\u{200f}' | '\u{200e}' => ' ',
            other => other,
        })
        .collect::<String>();
    mapped
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn is_diacritic(c: char) -> bool {
    matches!(c, '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{06D6}'..='\u{06ED}')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_arabic_variants_and_diacritics() {
        assert_eq!(normalize("كتابِ  خوب"), "کتاب خوب");
        assert_eq!(normalize("سارا"), "سارا");
    }

    #[test]
    fn display_collapses_spaces() {
        assert_eq!(display("  الف   ب "), "الف ب");
    }
}
