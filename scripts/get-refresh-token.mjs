import Snoowrap from 'snoowrap';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function getRefreshToken() {
  console.log('\n--- Reddit OAuth Refresh Token Helper ---\n');
  console.log('1. Go to https://www.reddit.com/prefs/apps');
  console.log('2. Click "create another app..." at the bottom.');
  console.log('3. Name: "My App Name"');
  console.log('4. Type: Select "script"');
  console.log('5. Redirect URI: http://localhost:3000 (or any valid URL)');
  console.log('6. Click "create app"\n');

  const clientId = await question('Enter your Client ID (the string under "personal use script"): ');
  const clientSecret = await question('Enter your Client Secret: ');
  const userAgent = await question('Enter your User Agent (e.g., "my-app/1.0.0 by username"): ');
  const redirectUri = 'http://localhost:3000';

  const authUrl = Snoowrap.getAuthUrl({
    clientId,
    scope: ['identity', 'read', 'submit', 'history', 'flair'],
    redirectUri,
    permanent: true,
    state: 'random_string'
  });

  console.log('\n7. Open this URL in your browser:\n');
  console.log(authUrl);
  console.log('\n8. After clicking "Allow", you will be redirected to a URL.');
  console.log('9. Copy the "code" parameter from that URL (the part after "code=").\n');

  const code = await question('Enter the "code" here: ');

  try {
    const refreshToken = await Snoowrap.fromAuthCode({
      code,
      userAgent,
      clientId,
      clientSecret,
      redirectUri
    }).refreshToken;

    console.log('\n--- SUCCESS! ---\n');
    console.log('Add these to your .env file:\n');
    console.log(`API_MODE=OAUTH`);
    console.log(`REDDIT_CLIENT_ID=${clientId}`);
    console.log(`REDDIT_CLIENT_SECRET=${clientSecret}`);
    console.log(`REDDIT_REFRESH_TOKEN=${refreshToken}`);
    console.log(`REDDIT_USER_AGENT=${userAgent}`);
    console.log('\n----------------\n');
  } catch (err) {
    console.error('\nError getting refresh token:', err.message);
  } finally {
    rl.close();
  }
}

getRefreshToken();
