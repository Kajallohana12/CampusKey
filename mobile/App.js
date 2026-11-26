/**
 * CampusKey mobile entry point.
 *
 * Plain JavaScript on purpose: the FYP proposal specifies React Native with
 * JavaScript. Feature modules live under src/ (api, components, screens,
 * session).
 *
 * @format
 */

import {useState} from 'react';
import {StatusBar} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import useSession from './src/session/useSession';
import AdmissionsScreen from './src/screens/AdmissionsScreen';
import ApplyScreen from './src/screens/ApplyScreen';
import BorrowScreen from './src/screens/BorrowScreen';
import CardRequestsScreen from './src/screens/CardRequestsScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';
import FaceScreen from './src/screens/FaceScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import MyCardScreen from './src/screens/MyCardScreen';
import ScanIdScreen from './src/screens/ScanIdScreen';
import SplashScreen from './src/screens/SplashScreen';
import StudentsScreen from './src/screens/StudentsScreen';
import {FEATURES} from './src/features';
import {colors} from './src/theme';

const REVIEWER_ROLES = ['DepartmentAdmin', 'SuperAdmin'];
const SCANNER_ROLES = ['SecurityGuard', 'SuperAdmin'];

function Root() {
  const session = useSession();
  const [route, setRoute] = useState('home');

  async function login(username, password) {
    const res = await session.login(username, password);
    if (!res?.requiresTwoFactor) {
      setRoute('home');
    }
    return res;
  }

  async function verifyTwoFactor(token, code) {
    const user = await session.verifyTwoFactor(token, code);
    setRoute('home');
    return user;
  }

  async function logout() {
    await session.logout();
    setRoute('login');
  }

  if (session.status === 'loading') {
    return <SplashScreen />;
  }

  if (session.status === 'anonymous') {
    if (route === 'apply') {
      return <ApplyScreen onBack={() => setRoute('login')} />;
    }

    return (
      <LoginScreen
        onLogin={login}
        onVerifyTwoFactor={verifyTwoFactor}
        onApply={() => setRoute('apply')}
        notice={session.notice}
      />
    );
  }

  if (session.user.mustChangePassword) {
    return (
      <ChangePasswordScreen
        user={session.user}
        onChangePassword={session.changePassword}
        onSignOut={logout}
      />
    );
  }

  if (route === 'admissions' && REVIEWER_ROLES.includes(session.user.role)) {
    return <AdmissionsScreen onBack={() => setRoute('home')} />;
  }

  if (route === 'students' && REVIEWER_ROLES.includes(session.user.role)) {
    return (
      <StudentsScreen
        user={session.user}
        onBack={() => setRoute('home')}
      />
    );
  }

  if (
    route === 'card-requests' &&
    REVIEWER_ROLES.includes(session.user.role)
  ) {
    return <CardRequestsScreen onBack={() => setRoute('home')} />;
  }

  if (route === 'my-card' && session.user.role === 'Student') {
    return (
      <MyCardScreen
        user={session.user}
        onBack={() => setRoute('home')}
      />
    );
  }

  if (
    route === 'borrow' &&
    FEATURES.borrowingLending &&
    session.user.role === 'Student'
  ) {
    return (
      <BorrowScreen
        user={session.user}
        onBack={() => setRoute('home')}
      />
    );
  }

  if (
    route === 'face' &&
    FEATURES.faceVerification &&
    session.user.role === 'Student'
  ) {
    return <FaceScreen onBack={() => setRoute('home')} />;
  }

  if (
    route === 'scan' &&
    FEATURES.scanId &&
    SCANNER_ROLES.includes(session.user.role)
  ) {
    return <ScanIdScreen onBack={() => setRoute('home')} />;
  }

  return (
    <HomeScreen
      user={session.user}
      onSignOut={logout}
      onOpenAdmissions={() => setRoute('admissions')}
      onOpenStudents={() => setRoute('students')}
      onOpenCardRequests={() => setRoute('card-requests')}
      onOpenMyCard={() => setRoute('my-card')}
      onOpenFace={() => setRoute('face')}
      onOpenBorrow={() => setRoute('borrow')}
      onOpenScan={() => setRoute('scan')}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={colors.navy} />
      <Root />
    </SafeAreaProvider>
  );
}
