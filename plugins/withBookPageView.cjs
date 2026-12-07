const fs = require('node:fs/promises');
const path = require('node:path');
const {
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

module.exports = function withBookPageView(config) {
  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;
    const importLine =
      'import com.dawson.localvoicebook.reader.BookPagePackage';

    if (!contents.includes(importLine)) {
      contents = contents.replace(
        /^package .+$/m,
        `$&\n\n${importLine}`,
      );
    }

    if (!contents.includes('add(BookPagePackage())')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (!contents.includes(anchor)) {
        throw new Error('未找到 MainApplication 的原生包注册位置');
      }
      contents = contents.replace(
        anchor,
        `${anchor}\n        add(BookPagePackage())`,
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const source = path.join(
        mod.modRequest.projectRoot,
        'native/android/reader',
      );
      const target = path.join(
        mod.modRequest.platformProjectRoot,
        'app/src/main/java/com/dawson/localvoicebook/reader',
      );
      await fs.mkdir(target, { recursive: true });
      await fs.cp(source, target, { recursive: true });
      return mod;
    },
  ]);
};
