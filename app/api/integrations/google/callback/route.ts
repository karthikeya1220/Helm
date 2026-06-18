import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      // If no session, redirect to login with an error
      return NextResponse.redirect(new URL('/login?error=SessionExpired', request.url));
    }

    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    if (error || !code) {
      return NextResponse.redirect(new URL(`/settings?error=${error || 'NoCode'}`, request.url));
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials not configured');
    }

    const protocol = request.headers.get('x-forwarded-proto') || 'http';
    const host = request.headers.get('host');
    const redirectUri = `${protocol}://${host}/api/integrations/google/callback`;

    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      console.error('Google token exchange error:', errText);
      throw new Error('Failed to exchange code for token');
    }

    const tokens = await tokenRes.json();

    // Optionally get the user's Google email to store as external_user_id
    let googleEmail = '';
    if (tokens.access_token) {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (userInfoRes.ok) {
        const userInfo = await userInfoRes.json();
        googleEmail = userInfo.email;
      }
    }

    // Save tokens to DB
    const { error: dbError } = await supabase
      .from('integrations')
      .upsert({
        user_id: user.id,
        provider: 'google',
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token || null, // Might be null if not prompted
        external_user_id: googleEmail,
        status: 'active',
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,provider' });

    if (dbError) throw new Error(dbError.message);

    // Redirect back to settings page
    return NextResponse.redirect(new URL('/settings', request.url));

  } catch (error: any) {
    console.error('Google callback error:', error);
    return NextResponse.redirect(new URL(`/settings?error=IntegrationFailed`, request.url));
  }
}
