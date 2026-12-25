const ResEdit = require('resedit'), fs = require('fs');
const exePath = "out/Collector's Demise-win32-x64/CollectorsDemise.exe";
const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const res = ResEdit.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync('icon.ico'));
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map(i => i.data));
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  ProductName: "Collector's Demise", FileDescription: "Collector's Demise", CompanyName: "Collector's Demise",
  LegalCopyright: "© 2026 Collector's Demise", OriginalFilename: 'CollectorsDemise.exe', InternalName: 'CollectorsDemise',
});
vi.removeStringValue({ lang: 1033, codepage: 1200 }, 'Comments');
vi.setFileVersion(6, 0, 0, 0, 1033); vi.setProductVersion(6, 0, 0, 0, 1033);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log('ok', fs.statSync(exePath).size);
