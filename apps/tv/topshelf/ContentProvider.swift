import Foundation
import TVServices

/// Podpowiedzi nad rzędem aplikacji na ekranie głównym Apple TV.
/// Gotowe zapytania zapisuje aplikacja (packages/core/src/shelf.ts), a rozszerzenie pyta serwer samo, więc lista jest świeża bez otwierania aplikacji.
final class ContentProvider: TVTopShelfContentProvider {
  override func loadTopShelfContent(completionHandler: @escaping (TVTopShelfContent?) -> Void) {
    guard let shelf = Shelf.stored() else { return completionHandler(nil) }
    Task { completionHandler(await shelf.content()) }
  }
}

struct Shelf: Decodable {
  struct Section: Decodable { let title: String; let urls: [String]; let wide: Bool }
  let server: String
  let profile: String
  let headers: [String: String]
  let look: String
  let sections: [Section]

  /// Podpisanie zmienia identyfikator aplikacji, a razem z nim nazwę wspólnej grupy. Rozszerzenie leży w Aplikacja.app/PlugIns.
  static let group: String? = {
    let app = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
    return Bundle(url: app)?.bundleIdentifier.map { "group.\($0)" }
  }()
  static func stored() -> Shelf? {
    guard let group, let raw = UserDefaults(suiteName: group)?.string(forKey: "shelf") else { return nil }
    return try? JSONDecoder().decode(Shelf.self, from: Data(raw.utf8))
  }

  func content() async -> TVTopShelfContent? {
    // Równolegle, bo system nie czeka na podpowiedzi długo.
    let loaded = await withTaskGroup(of: (String, [Item]).self, returning: [String: [Item]].self) { tasks in
      for url in sections.flatMap(\.urls) { tasks.addTask { (url, await load(url)) } }
      return await tasks.reduce(into: [:]) { $0[$1.0] = $1.1 }
    }
    var filled: [(section: Section, items: [Item])] = []
    var seen = Set<String>()
    for section in sections {
      // Serial zaczęty i jego następny odcinek to jedna podpowiedź.
      let items = section.urls.flatMap { loaded[$0] ?? [] }.filter { seen.insert($0.seriesId ?? $0.id).inserted }
      if !items.isEmpty { filled.append((section, items)) }
    }
    guard !filled.isEmpty else { return nil }
    return look == "rows" ? rows(filled) : carousel(filled)
  }

  private func rows(_ filled: [(section: Section, items: [Item])]) -> TVTopShelfContent {
    TVTopShelfSectionedContent(sections: filled.map { section, items -> TVTopShelfItemCollection<TVTopShelfSectionedItem> in
      let list = TVTopShelfItemCollection<TVTopShelfSectionedItem>(items: items.map { (item: Item) -> TVTopShelfSectionedItem in
        let card = TVTopShelfSectionedItem(identifier: "\(section.title).\(item.id)")
        card.title = item.label
        card.imageShape = section.wide ? .hdtv : .poster
        card.playbackProgress = item.progress
        card.setImageURL(image(item, wide: section.wide, width: 600), for: .screenScale1x)
        card.setImageURL(image(item, wide: section.wide, width: 1200), for: .screenScale2x)
        act(card, item)
        return card
      })
      list.title = section.title
      return list
    })
  }

  private func carousel(_ filled: [(section: Section, items: [Item])]) -> TVTopShelfContent {
    let cards = filled.flatMap { section, items -> [TVTopShelfCarouselItem] in
      // Kadr na cały ekran potrzebuje tła; sam plakat byłby nieczytelnie powiększony.
      items.filter { $0.backdrop != nil }.prefix(5).map { (item: Item) -> TVTopShelfCarouselItem in
        let card = TVTopShelfCarouselItem(identifier: "\(section.title).\(item.id)")
        card.contextTitle = section.title
        card.title = item.seriesName ?? item.name
        card.summary = [item.episode, item.overview].compactMap { $0 }.joined(separator: "\n")
        card.genre = item.genres?.first
        card.duration = item.seconds
        card.creationDate = item.date
        card.mediaOptions = item.media
        card.setImageURL(image(item, full: 1920), for: .screenScale1x)
        card.setImageURL(image(item, full: 3840), for: .screenScale2x)
        act(card, item)
        return card
      }
    }
    return cards.isEmpty ? rows(filled) : TVTopShelfCarouselContent(style: .details, items: cards)
  }

  private func act(_ card: TVTopShelfItem, _ item: Item) {
    card.displayAction = link("open", item).map { TVTopShelfAction(url: $0) }
    card.playAction = link("play", item).map { TVTopShelfAction(url: $0) }
  }
  private func link(_ verb: String, _ item: Item) -> URL? {
    var link = URLComponents()
    link.scheme = "kindajellyfin"
    link.host = verb
    link.queryItems = [URLQueryItem(name: "item", value: item.id), URLQueryItem(name: "profile", value: profile)]
    return link.url
  }

  private func image(_ item: Item, wide: Bool, width: Int) -> URL? {
    if wide {
      if item.type == "Episode", let tag = item.imageTags?["Primary"] { return url(item.id, "Primary", tag, width) }
      if let picture = item.backdrop { return url(picture.id, "Backdrop", picture.tag, width) }
    }
    if let series = item.seriesId, let tag = item.seriesPrimaryImageTag { return url(series, "Primary", tag, width) }
    return item.imageTags?["Primary"].flatMap { url(item.id, "Primary", $0, width) }
  }
  private func image(_ item: Item, full width: Int) -> URL? { item.backdrop.flatMap { url($0.id, "Backdrop", $0.tag, width) } }
  private func url(_ id: String, _ kind: String, _ tag: String, _ width: Int) -> URL? {
    URL(string: "\(server)/Items/\(id)/Images/\(kind)?tag=\(tag)&maxWidth=\(width)&quality=85")
  }

  /// Gdy serwer nie odpowiada, wraca ostatnia zapisana odpowiedź.
  private func load(_ address: String) async -> [Item] {
    guard let url = URL(string: address) else { return [] }
    var request = URLRequest(url: url, timeoutInterval: 6)
    headers.forEach { request.setValue($1, forHTTPHeaderField: $0) }
    let file = copy(address)
    if let (data, response) = try? await URLSession.shared.data(for: request), (response as? HTTPURLResponse)?.statusCode == 200, let items = Self.items(data) {
      if let file { try? data.write(to: file, options: .atomic) }
      return items
    }
    return file.flatMap { try? Data(contentsOf: $0) }.flatMap(Self.items) ?? []
  }
  private func copy(_ address: String) -> URL? {
    // hashValue zmienia się przy każdym uruchomieniu, stąd własny skrót.
    let name = address.utf8.reduce(UInt64(5381)) { ($0 &* 33) ^ UInt64($1) }
    return FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first?.appendingPathComponent("shelf-\(name).json")
  }
  static func items(_ data: Data) -> [Item]? {
    struct Page: Decodable { let Items: [Item] }
    let decoder = JSONDecoder()
    return (try? decoder.decode(Page.self, from: data))?.Items ?? (try? decoder.decode([Item].self, from: data))
  }
}

struct Item: Decodable {
  struct Stream: Decodable {
    let type: String?, range: String?, profile: String?, width: Int?
    enum CodingKeys: String, CodingKey { case type = "Type", range = "VideoRangeType", profile = "Profile", width = "Width" }
  }
  struct Progress: Decodable {
    let percent: Double?
    enum CodingKeys: String, CodingKey { case percent = "PlayedPercentage" }
  }
  let id: String, name: String, type: String?, overview: String?, genres: [String]?
  let seriesId: String?, seriesName: String?, seriesPrimaryImageTag: String?, number: Int?, season: Int?
  let imageTags: [String: String]?, backdropTags: [String]?, parentBackdropId: String?, parentBackdropTags: [String]?
  let ticks: Double?, premiere: String?, streams: [Stream]?, data: Progress?
  enum CodingKeys: String, CodingKey {
    case id = "Id", name = "Name", type = "Type", overview = "Overview", genres = "Genres"
    case seriesId = "SeriesId", seriesName = "SeriesName", seriesPrimaryImageTag = "SeriesPrimaryImageTag", number = "IndexNumber", season = "ParentIndexNumber"
    case imageTags = "ImageTags", backdropTags = "BackdropImageTags", parentBackdropId = "ParentBackdropItemId", parentBackdropTags = "ParentBackdropImageTags"
    case ticks = "RunTimeTicks", premiere = "PremiereDate", streams = "MediaStreams", data = "UserData"
  }

  var episode: String? {
    guard type == "Episode", let season, let number else { return nil }
    return "S\(season) O\(number) \(name)"
  }
  var label: String { seriesName.map { show in episode.map { "\(show): \($0)" } ?? show } ?? name }
  var progress: Double { min(1, max(0, (data?.percent ?? 0) / 100)) }
  var seconds: TimeInterval { (ticks ?? 0) / 10_000_000 }
  var date: Date? { premiere.flatMap { ISO8601DateFormatter().date(from: String($0.prefix(19)) + "Z") } }
  var backdrop: (id: String, tag: String)? {
    if let tag = backdropTags?.first { return (id, tag) }
    if let parent = parentBackdropId, let tag = parentBackdropTags?.first { return (parent, tag) }
    return nil
  }
  var media: TVTopShelfCarouselItem.MediaOptions {
    var options: TVTopShelfCarouselItem.MediaOptions = []
    if let video = streams?.first(where: { $0.type == "Video" }) {
      let width = video.width ?? 0, range = video.range ?? ""
      if width >= 3000 { options.insert(.videoResolution4K) } else if width >= 1200 { options.insert(.videoResolutionHD) }
      if range.hasPrefix("DOVI") { options.insert(.videoColorSpaceDolbyVision) } else if range.hasPrefix("HDR") || range == "HLG" { options.insert(.videoColorSpaceHDR) }
    }
    if streams?.contains(where: { $0.type == "Audio" && ($0.profile ?? "").contains("Atmos") }) == true { options.insert(.audioDolbyAtmos) }
    return options
  }
}
