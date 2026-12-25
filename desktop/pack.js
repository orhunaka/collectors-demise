const { packager } = require('@electron/packager');
const common = {
  dir: '.',
  out: 'out',
  overwrite: true,
  asar: true,
  name: "Collector's Demise",
  executableName: 'CollectorsDemise',
  appBundleId: 'com.collectorsdemise.game',
  appCategoryType: 'public.app-category.card-games',
  appCopyright: "© 2026 Collector's Demise",
  appVersion: '6.0.0',
  buildVersion: '6.0.0',
  ignore: [/^\/out/, /^\/pack\.js$/, /^\/node_modules/, /^\/icon\.(ico|icns)$/, /^\/package-lock\.json$/],
  prune: true,
};
(async () => {
  const which = process.argv.slice(2);
  for (const [platform, arch, extra] of [
    ['linux', 'x64', {}],
    ['win32', 'x64', {}], // icon and version info are written afterwards with resedit (no Wine needed)
    ['darwin', 'x64', { icon: 'icon.icns' }],
    ['darwin', 'arm64', { icon: 'icon.icns' }],
  ]) {
    if (which.length && !which.includes(platform + '-' + arch)) continue;
    const p = await packager({ ...common, platform, arch, ...extra });
    console.log('built', p.join(', '));
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
