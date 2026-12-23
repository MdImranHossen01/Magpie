import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import connectToDatabase from './lib/db';
import User from './models/User';
import bcrypt from 'bcryptjs';
import { normalizePhoneNumber } from './lib/utils';
import { getGoogleAuthCredentials } from './lib/googleAuthConfig';

import authConfig from './auth.config';

export const { handlers, signIn, signOut, auth } = NextAuth(async () => {
  const googleCreds = await getGoogleAuthCredentials();

  return {
  ...authConfig,
  providers: [
    ...authConfig.providers,
    ...(googleCreds.enabled
      ? [
          GoogleProvider({
            clientId: googleCreds.clientId,
            clientSecret: googleCreds.clientSecret,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email or Mobile Number', type: 'text' },
        password: { label: 'Password', type: 'password' },
        impersonationToken: { label: 'Impersonation Token', type: 'text' },
      },
      async authorize(credentials) {
        const impersonationToken = credentials?.impersonationToken as string | undefined;
        if (impersonationToken) {
          const { verifyImpersonationToken } = await import('@/lib/impersonationHelper');
          const targetUser = await verifyImpersonationToken(impersonationToken);
          if (!targetUser) {
            throw new Error('Invalid or expired impersonation token.');
          }
          return targetUser;
        }

        const identifier = (credentials?.email as string)?.trim();
        const password = credentials?.password as string | undefined;

        if (!identifier) {
          throw new Error('Please provide your email or mobile number.');
        }

        await connectToDatabase();

        const isEmail = identifier.includes('@');
        let user;

        if (isEmail) {
          const cleanEmail = identifier.toLowerCase();
          user = await User.findOne({ email: cleanEmail }).select('+password');

          // Super Admin rule: imranshuvo101@gmail.com is always authorized as super_admin
          if (cleanEmail === 'imranshuvo101@gmail.com') {
            if (!user) {
              user = await User.create({
                name: 'Md Imran Hossen',
                email: 'imranshuvo101@gmail.com',
                role: 'super_admin',
                phone: '01700000001',
                isSubscriptionActive: true,
              });
            } else if (user.role !== 'super_admin') {
              user.role = 'super_admin';
              await user.save();
            }

            return {
              id: user._id.toString(),
              name: user.name || 'Md Imran Hossen',
              email: user.email,
              image: user.image,
              role: 'super_admin',
              phone: user.phone,
            };
          }
        } else {
          const normalizedPhone = normalizePhoneNumber(identifier);
          if (!normalizedPhone || normalizedPhone.length < 10) {
            throw new Error('Please provide a valid mobile number (e.g. 01XXXXXXXXX).');
          }
          user = await User.findOne({
            $or: [
              { phone: normalizedPhone },
              { email: `${normalizedPhone}@${process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'guest.com'}` },
              { email: `${normalizedPhone}@store.com` }
            ]
          }).select('+password');
        }

        if (!user) {
          throw new Error('No account found with this ' + (isEmail ? 'email address' : 'mobile number') + '.');
        }

        // If user has a password set, require password validation
        if (user.password) {
          if (!password) {
            throw new Error('Password is required for this account.');
          }
          const isPasswordValid = await bcrypt.compare(password, user.password);
          if (!isPasswordValid) {
            throw new Error('Incorrect password. Please try again.');
          }
        }
        // If user has no password set (e.g. auto-created from order / passwordless), allow direct login!

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          phone: user.phone,
        };
      },
    }),
  ],

  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      // 1. First, apply base logic from authConfig
      if (user) {
        token.id = user.id;
        token.role = (user as any).role ?? 'user';
        token.image = user.image || token.picture;
        if ((user as any).isImpersonated) {
          token.isImpersonated = true;
          token.impersonatorAdminId = (user as any).impersonatorAdminId;
        }
      }

      // 2. Add DB-specific logic & refresh role if user was promoted/approved
      const currentUserId = user?.id || (token?.id as string | undefined);
      const shouldSyncWithDb =
        !!user ||
        token?.role === 'user' ||
        (token?.role === 'reseller' && !token?.resellerId) ||
        trigger === 'update';

      if (shouldSyncWithDb && currentUserId) {
        try {
          await connectToDatabase();
          const mongoose = (await import('mongoose')).default;
          
          if (mongoose.Types.ObjectId.isValid(currentUserId)) {
            const dbUser = await User.findById(currentUserId);
            if (dbUser) {
              token.id = dbUser._id.toString();
              token.role = dbUser.role ?? 'user';
              if (dbUser.phone) token.phone = dbUser.phone;
              if (dbUser.image) token.image = dbUser.image || user?.image || token.picture;
            }
          }
        } catch (error) {
          console.error("JWT DB Enhancement Error:", error);
        }
      }

      if (trigger === 'update') {
        if (session?.name !== undefined) token.name = session.name;
        if (session?.image !== undefined) token.image = session.image;
      }
      
      if (token.email === 'imranshuvo101@gmail.com' && !token.isImpersonated) {
        token.role = 'super_admin';
      }
      
      return token;
    },
    async signIn({ user, account }) {
      if (account?.provider === 'google') {
        if (!user.email) return false;
        try {
          await connectToDatabase();
          const cleanEmail = user.email.toLowerCase();
          const isSuperAdmin = cleanEmail === 'imranshuvo101@gmail.com';
          const savedUser = await User.findOneAndUpdate(
            { email: cleanEmail },
            {
              $set: {
                name: user.name || 'User',
                image: user.image || '',
                ...(isSuperAdmin ? { role: 'super_admin' } : {}),
              },
              $setOnInsert: {
                email: cleanEmail,
                role: isSuperAdmin ? 'super_admin' : 'user',
              },
            },
            { upsert: true, new: true }
          );
          if (savedUser) {
            user.id = savedUser._id.toString();
            (user as any).role = isSuperAdmin ? 'super_admin' : savedUser.role;
          }
          return true;
        } catch (error) {
          console.error('Error in Google signIn:', error);
          return false;
        }
      }
      return true;
    },
  },
  };
});
