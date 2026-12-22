import AetherEngine
import UIKit

/// Rysuje napisy tekstowe (także proste style ASS) i graficzne (PGS). Pełne efekty ASS wymagają libass.
@MainActor
final class SubtitleOverlay: UIView {
  private var shown: [Int] = []
  var look = PlayerSubtitleStyle() { didSet { shown = [-1] } } // wymusza narysowanie od nowa

  override init(frame: CGRect) {
    super.init(frame: frame)
    isUserInteractionEnabled = false
  }
  required init?(coder: NSCoder) { fatalError("init(coder:) nie jest używany") }

  func show(_ cues: [SubtitleCue]) {
    let ids = cues.map(\.id)
    guard ids != shown else { return }
    shown = ids
    subviews.forEach { $0.removeFromSuperview() }
    var bottom = bounds.height * (1 - look.bottom)
    for cue in cues {
      switch cue.body {
      case .image(let image): addSubview(imageView(image))
      case .text(let text): bottom = place(label(NSAttributedString(string: text, attributes: style())), cue.placement, bottom)
      case .richText(let runs):
        let line = NSMutableAttributedString()
        for run in runs { line.append(NSAttributedString(string: run.text, attributes: style(run))) }
        bottom = place(label(line), cue.placement, bottom)
      }
    }
  }

  private func imageView(_ image: SubtitleImage) -> UIView {
    let view = UIImageView(image: UIImage(cgImage: image.cgImage))
    // position jest ułamkiem kadru napisów, a kadr bywa wyższy niż obraz, więc dopasowujemy go po szerokości.
    let height = image.canvasSize.width > 0 ? bounds.width * image.canvasSize.height / image.canvasSize.width : bounds.height
    let top = (bounds.height - height) / 2
    view.frame = CGRect(x: image.position.minX * bounds.width, y: top + image.position.minY * height,
                        width: image.position.width * bounds.width, height: image.position.height * height)
    return view
  }

  private func style(_ run: SubtitleTextRun? = nil) -> [NSAttributedString.Key: Any] {
    let size = max(16, bounds.height * 0.048 * look.scale)
    var font = UIFont.systemFont(ofSize: size, weight: run?.isBold == true ? .bold : .semibold)
    if run?.isItalic == true, let d = font.fontDescriptor.withSymbolicTraits(font.fontDescriptor.symbolicTraits.union(.traitItalic)) { font = UIFont(descriptor: d, size: size) }
    var color = Self.color(look.color)
    if let c = run?.color { color = UIColor(red: CGFloat(c.r) / 255, green: CGFloat(c.g) / 255, blue: CGFloat(c.b) / 255, alpha: 1) }
    var out: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
    if run?.isUnderlined == true { out[.underlineStyle] = NSUnderlineStyle.single.rawValue }
    if run?.isStruckThrough == true { out[.strikethroughStyle] = NSUnderlineStyle.single.rawValue }
    if !look.box {
      let shadow = NSShadow()
      shadow.shadowColor = UIColor.black
      shadow.shadowBlurRadius = 6
      out[.shadow] = shadow
    }
    return out
  }
  private static func color(_ hex: String) -> UIColor {
    let v = UInt32(hex.dropFirst(), radix: 16) ?? 0xffffff
    return UIColor(red: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
  }

  private func label(_ text: NSAttributedString) -> UILabel {
    let label = UILabel()
    label.numberOfLines = 0
    label.attributedText = text
    label.textAlignment = .center
    if look.box {
      label.backgroundColor = UIColor.black.withAlphaComponent(0.7)
      label.layer.cornerRadius = 8
      label.clipsToBounds = true
    }
    return label
  }

  /// Zwraca nową dolną krawędź, żeby kolejne linie się nie nakładały.
  private func place(_ label: UILabel, _ placement: SubtitleTextPlacement?, _ bottom: CGFloat) -> CGFloat {
    var size = label.sizeThatFits(CGSize(width: bounds.width * 0.8, height: .greatestFiniteMagnitude))
    if look.box { size.width += 28; size.height += 10 }
    addSubview(label)
    if let p = placement?.position {
      label.frame = CGRect(origin: .zero, size: size)
      label.center = CGPoint(x: p.x * bounds.width, y: p.y * bounds.height)
      return bottom
    }
    let row = ((placement?.alignment ?? 2) - 1) / 3 // 0 dół, 1 środek, 2 góra
    let y = row == 2 ? bounds.height * 0.08 : row == 1 ? (bounds.height - size.height) / 2 : bottom - size.height
    label.frame = CGRect(x: (bounds.width - size.width) / 2, y: y, width: size.width, height: size.height)
    return row == 0 ? y - 8 : bottom
  }
}
