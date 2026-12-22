Pod::Spec.new do |s|
  s.name = 'KindaPlayer'
  s.version = '0.1.0'
  s.summary = 'Odtwarzacz kindajellyfin oparty na AetherEngine'
  s.homepage = 'https://github.com/superuser404notfound/AetherEngine'
  s.license = 'LGPL-3.0'
  s.author = 'kindajellyfin'
  s.source = { :path => '.' }
  s.platforms = { :tvos => '17.4', :ios => '17.4' }
  s.swift_version = '6.0'
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'
  spm_dependency(s,
    url: 'https://github.com/superuser404notfound/AetherEngine',
    requirement: { kind: 'upToNextMajorVersion', minimumVersion: '7.85.0' },
    products: ['AetherEngine'])
end
