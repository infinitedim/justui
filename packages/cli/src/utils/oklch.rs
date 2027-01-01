//! Legacy seed conversion aligned with tokens' OklchEngine.fromColor.

use anyhow::{Context, Result};

fn linear(byte: u8) -> f64 {
    let value = f64::from(byte) / 255.0;
    if value <= 0.04045 {
        value / 12.92
    } else {
        ((value + 0.055) / 1.055).powf(2.4)
    }
}

fn to_oklch(rgb: [u8; 3]) -> (f64, f64, f64) {
    let [red, green, blue] = rgb.map(linear);
    let long = (0.412_221_470_8 * red + 0.536_332_536_3 * green + 0.051_445_952_9 * blue).cbrt();
    let medium = (0.211_903_498_2 * red + 0.680_699_545_1 * green + 0.107_396_956_6 * blue).cbrt();
    let short = (0.088_302_461_9 * red + 0.281_718_837_6 * green + 0.629_978_700_5 * blue).cbrt();
    let lightness = (0.210_454_255_3 * long + 0.793_617_785_0 * medium - 0.004_072_046_8 * short)
        .clamp(0.0, 1.0);
    let lab_a = 1.977_998_495_1 * long - 2.428_592_205_0 * medium + 0.450_593_709_9 * short;
    let lab_b = 0.025_904_037_1 * long + 0.782_771_766_2 * medium - 0.808_675_797_3 * short;
    let chroma = lab_a.hypot(lab_b);
    if chroma < 1e-6 {
        return (lightness, 0.0, 0.0);
    }
    let hue = lab_b.atan2(lab_a).to_degrees().rem_euclid(360.0);
    (lightness, chroma, hue)
}

fn parse_hex(hex: &str) -> Result<[u8; 3]> {
    let hex = hex.strip_prefix('#').unwrap_or(hex);
    anyhow::ensure!(
        matches!(hex.len(), 3 | 6) && hex.bytes().all(|byte| byte.is_ascii_hexdigit()),
        "invalid seed hex"
    );
    let [r, g, b] = if hex.len() == 3 {
        [&hex[0..1], &hex[1..2], &hex[2..3]]
            .map(|channel| u8::from_str_radix(channel, 16).map(|digit| digit * 17))
    } else {
        [&hex[0..2], &hex[2..4], &hex[4..6]].map(|channel| u8::from_str_radix(channel, 16))
    };
    Ok([r?, g?, b?])
}

/// Convert a 3- or 6-digit hex seed to a neutral tint hue.
pub(crate) fn seed_tint_hue(hex: &str) -> Result<Option<u16>> {
    let (_, chroma, hue) = to_oklch(parse_hex(hex).context("invalid seed hex")?);
    if chroma < 0.02 {
        return Ok(None);
    }
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "normalized hue rounded to an integer is in 0..=360"
    )]
    let nearest = hue.round() as u16;
    Ok(Some(nearest % 360))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_seed_like_dart() {
        for (hex, expected) in [
            ("ffffff", (1.0, 0.0, 0.0)),
            ("000000", (0.0, 0.0, 0.0)),
            ("808080", (0.59987, 0.0, 0.0)),
            ("3b82f6", (0.62308, 0.18801, 259.81)),
            ("a3e635", (0.84932, 0.20734, 128.85)),
        ] {
            let (lightness, chroma, hue) = to_oklch(parse_hex(hex).unwrap());
            assert!((lightness - expected.0).abs() <= 0.001, "{hex}");
            assert!((chroma - expected.1).abs() <= 0.001, "{hex}");
            assert!((hue - expected.2).abs() <= 0.5, "{hex}");
        }
        assert_eq!(seed_tint_hue("#808080").unwrap(), None);
        assert_eq!(seed_tint_hue("#3b82f6").unwrap(), Some(260));
        assert_eq!(
            seed_tint_hue("#abc").unwrap(),
            seed_tint_hue("aabbcc").unwrap()
        );
        assert!(seed_tint_hue("#gggggg").is_err());
    }
}
