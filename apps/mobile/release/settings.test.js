/* global describe, it, expect */
const appJson = require('../app.json');
const easJson = require('../eas.json');
const { CHANNELS, requireReleaseSettings, updateEnv } = require('./settings');

const complete = {
  EXPO_PUBLIC_REVENUECAT_KEY: 'key',
  EXPO_PUBLIC_SYNC: 'on',
  EXPO_PUBLIC_API_URL: 'https://api.example.com/v1',
};

describe('the settings of a release', () => {
  it('lets a complete one through', () => {
    expect(() => requireReleaseSettings('update', complete)).not.toThrow();
  });

  it.each(['EXPO_PUBLIC_REVENUECAT_KEY', 'EXPO_PUBLIC_API_URL'])('refuses one without %s', (name) =>
    expect(() => requireReleaseSettings('update', { ...complete, [name]: '' })).toThrow(name),
  );
});

describe('an update', () => {
  it('takes the settings of the builds it is for', () => {
    for (const channel of CHANNELS) {
      expect(updateEnv(easJson, channel)).toMatchObject(easJson.build[channel].env);
      // Anything else gets the DEV app's runtime version, and the update reaches no one.
      expect(updateEnv(easJson, channel).APP_VARIANT).toBe('production');
    }
    expect(updateEnv(easJson, 'preview').EXPO_PUBLIC_SYNC).toBe('off');
    expect(updateEnv(easJson, 'production').EXPO_PUBLIC_SYNC).toBe('on');
  });

  it('refuses any other channel', () => {
    for (const channel of [undefined, 'closed', 'development', 'constructor']) {
      expect(() => updateEnv(easJson, channel)).toThrow('Choose a channel');
    }
  });

  it('for the testers never comes from the production channel', () => {
    // `closed` is the same app as `preview`, so it takes the same updates.
    expect(easJson.build.closed).toMatchObject({ extends: 'preview' });
    expect(easJson.build.closed.channel).toBeUndefined();
    expect(easJson.build.development.channel).toBeUndefined();
  });

  it("is asked for at this project's address", () => {
    const { updates, extra } = appJson.expo;
    expect(updates.url).toBe(`https://u.expo.dev/${extra.eas.projectId}`);
  });
});
