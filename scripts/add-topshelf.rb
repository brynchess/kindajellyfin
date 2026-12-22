# Dodaje rozszerzenie ekranu głównego (Top Shelf) do projektu wygenerowanego przez expo prebuild.
# Użycie, przed pod install: ruby scripts/add-topshelf.rb apps/tv
require 'json'
require 'xcodeproj'

root = File.expand_path(ARGV.fetch(0))
config = JSON.parse(File.read("#{root}/app.json"))['expo']
project = Xcodeproj::Project.open("#{root}/ios/kindajellyfin.xcodeproj")
app = project.targets.find { |t| t.name == 'kindajellyfin' } or abort 'Brak celu kindajellyfin'
abort 'Rozszerzenie jest już dodane' if project.targets.any? { |t| t.name == 'TopShelf' }

shelf = project.new_target(:app_extension, 'TopShelf', :tvos, '17.4', nil, :swift)
# Szablon dopina Foundation ścieżką z konkretnego SDK; Swift łączy systemowe biblioteki sam.
shelf.frameworks_build_phase.files.to_a.each { |f| shelf.frameworks_build_phase.remove_build_file(f) }
group = project.main_group.new_group('TopShelf', '../topshelf')
shelf.add_file_references([group.new_file('ContentProvider.swift')])
group.new_file('Info.plist')
shelf.build_configurations.each do |c|
  c.build_settings.merge!(
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{config['ios']['bundleIdentifier']}.topshelf",
    'PRODUCT_NAME' => 'TopShelf', 'INFOPLIST_FILE' => '../topshelf/Info.plist', 'GENERATE_INFOPLIST_FILE' => 'NO',
    'MARKETING_VERSION' => config['version'], 'CURRENT_PROJECT_VERSION' => '1',
    'SDKROOT' => 'appletvos', 'TVOS_DEPLOYMENT_TARGET' => '17.4', 'TARGETED_DEVICE_FAMILY' => '3', 'SWIFT_VERSION' => '5.0',
    'APPLICATION_EXTENSION_API_ONLY' => 'YES', 'SKIP_INSTALL' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  )
end

app.add_dependency(shelf)
embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
embed.add_file_reference(shelf.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
# Za skryptami bez listy wyników Xcode widzi pętlę zależności, więc kopiowanie idzie zaraz po zasobach.
app.build_phases.move(embed, app.build_phases.index(app.resources_build_phase) + 1)
project.save
puts "Dodano TopShelf: #{app.build_phases.map(&:display_name).join(', ')}"
