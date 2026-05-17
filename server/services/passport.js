import passport from 'passport';
import { Strategy as GitHubStrategy } from 'passport-github2';
import User from '../models/User.js';

export function configurePassport() {
  passport.use(
    new GitHubStrategy(
      {
        clientID: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL: `${process.env.SERVER_BASE_URL || 'http://localhost:5000'}/api/auth/github/callback`,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email =
            (profile.emails && profile.emails[0]?.value) ||
            `${profile.username}@github.noemail`;

          let user = await User.findOne({ githubId: profile.id });

          if (!user) {
            // Check if email already registered locally
            user = await User.findOne({ email });
            if (user) {
              // Link GitHub to existing account
              user.githubId = profile.id;
              user.githubUsername = profile.username;
              user.avatar = profile.photos?.[0]?.value || user.avatar;
              if (!user.name) user.name = profile.displayName || profile.username;
              await user.save();
            } else {
              // Create new user
              user = await User.create({
                name: profile.displayName || profile.username || '',
                email,
                githubId: profile.id,
                githubUsername: profile.username,
                avatar: profile.photos?.[0]?.value || '',
                authProvider: 'github',
              });
            }
          }

          return done(null, user);
        } catch (err) {
          return done(err);
        }
      },
    ),
  );

  passport.serializeUser((user, done) => done(null, user._id.toString()));
  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id);
      done(null, user);
    } catch (err) {
      done(err);
    }
  });
}
