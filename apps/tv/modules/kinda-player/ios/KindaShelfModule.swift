import ExpoModulesCore
#if os(tvOS)
import TVServices
#endif

/// Dane dla rozszerzenia ekranu głównego (apps/tv/topshelf). Trafiają do wspólnej grupy, bo rozszerzenie nie widzi pęku kluczy aplikacji.
public final class KindaShelfModule: Module {
  public func definition() -> ModuleDefinition {
    Name("KindaShelf")

    Function("save") { (shelf: String?) in
      // Podpisanie dopisuje do identyfikatora numer zespołu, tak samo do nazwy grupy.
      guard let id = Bundle.main.bundleIdentifier, let store = UserDefaults(suiteName: "group.\(id)") else { return }
      if let shelf { store.set(shelf, forKey: "shelf") } else { store.removeObject(forKey: "shelf") }
      Self.changed()
    }
    Function("refresh") { Self.changed() }
  }

  private static func changed() {
    #if os(tvOS)
    TVTopShelfContentProvider.topShelfContentDidChange()
    #endif
  }
}
