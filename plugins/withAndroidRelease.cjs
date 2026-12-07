const { withGradleProperties } = require('expo/config-plugins');

module.exports = function withAndroidRelease(config) {
  return withGradleProperties(config, (mod) => {
    const keys = [
      'android.enableMinifyInReleaseBuilds',
      'android.enableShrinkResourcesInReleaseBuilds',
    ];

    mod.modResults = [
      ...mod.modResults.filter(
        (item) => item.type !== 'property' || !keys.includes(item.key),
      ),
      ...keys.map((key) => ({ type: 'property', key, value: 'true' })),
    ];

    return mod;
  });
};
