// Game settings. Fill in the Supabase project URL and publishable key to turn on accounts.
// The publishable key is meant to be public; the database's security rules protect player data.
const CONFIG = {
  version: '6.1.1',
  supabaseUrl: 'https://eykssudsamfzxajattqk.supabase.co',
  supabaseKey: 'sb_publishable_vh0VkPeMu--A-dNqj7PdnA_fZJYTExs',
  // Rewarded ads on the website: the AdSense publisher ID. Empty = no ads.
  // Turn on with 'ca-pub-1161439418812642' once Google has approved H5 Games Ads for this account.
  adsClient: '',
  // true while testing: Google shows test ads only
  adsTest: false,
};
