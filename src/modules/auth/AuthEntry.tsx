import { useState } from 'react';
import { EmailCodePage } from './EmailCodePage';
import { LoginPage } from './LoginPage';

export function AuthEntry() {
  const [screen, setScreen] = useState<'login' | 'email-code'>('login');
  if (screen === 'email-code') {
    return <EmailCodePage onBack={() => setScreen('login')} />;
  }
  return <LoginPage onEmailCode={() => setScreen('email-code')} />;
}
