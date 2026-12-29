import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { ParentProvider } from '../context/ParentContext';
import { StudentProvider, StudentHomeScreen } from '../screens/student/StudentHomeScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { ProfileScreen } from '../screens/shared/ProfileScreen';
import { NoticesEventsScreen } from '../screens/shared/NoticesEventsScreen';
import { LibraryScreen } from '../screens/shared/LibraryScreen';
import { TransportScreen } from '../screens/shared/TransportScreen';
import { HostelScreen } from '../screens/shared/HostelScreen';
import { ExamsScreen } from '../screens/shared/ExamsScreen';
import { ParentHomeScreen } from '../screens/parent/ParentHomeScreen';
import { ParentAcademicsScreen } from '../screens/parent/ParentAcademicsScreen';
import { ParentFeesScreen } from '../screens/parent/ParentFeesScreen';
import { ParentLeaveScreen } from '../screens/parent/ParentLeaveScreen';
import { StudentHomeworkScreen } from '../screens/student/StudentHomeworkScreen';
import { StudentExamsScreen } from '../screens/student/StudentExamsScreen';
import { StaffHomeScreen } from '../screens/staff/StaffHomeScreen';
import { SuperAdminSchoolsScreen } from '../screens/staff/SuperAdminSchoolsScreen';
import { StudentsScreen } from '../screens/staff/StudentsScreen';
import { AttendanceScreen } from '../screens/staff/AttendanceScreen';
import { FeesScreen } from '../screens/staff/FeesScreen';
import { StaffLeavesScreen } from '../screens/staff/StaffLeavesScreen';
import { MoreHubScreen } from '../screens/staff/MoreHubScreen';
import { ErrorBanner, LoadingView } from '../components/ui';
import { colors, spacing } from '../theme';

type AuthStackParamList = {
  Login: undefined;
  ForgotPassword: { initialEmail?: string } | undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const StaffRootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const sharedHeaderOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '700' as const, fontSize: 17 },
  headerShadowVisible: false,
};

const tabScreenOptions = (iconName: keyof typeof Ionicons.glyphMap) => ({
  tabBarIcon: ({ color, size }: { color: string; size: number }) => (
    <Ionicons name={iconName} size={size} color={color} />
  ),
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.textMuted,
  tabBarStyle: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    paddingBottom: 4,
    height: 58,
  },
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600' as const },
  ...sharedHeaderOptions,
});

const ParentTabs: React.FC = () => {
  const { t } = useAuth();
  return (
    <ParentProvider>
      <Tab.Navigator>
        <Tab.Screen
          name="ParentHome"
          component={ParentHomeScreen}
          options={{ ...tabScreenOptions('home-outline'), title: t('tabHome'), headerTitle: t('appName') }}
        />
        <Tab.Screen
          name="ParentAcademics"
          component={ParentAcademicsScreen}
          options={{ ...tabScreenOptions('book-outline'), title: t('tabAcademics') }}
        />
        <Tab.Screen
          name="ParentFees"
          component={ParentFeesScreen}
          options={{ ...tabScreenOptions('wallet-outline'), title: t('tabFees') }}
        />
        <Tab.Screen
          name="ParentLeave"
          component={ParentLeaveScreen}
          options={{ ...tabScreenOptions('calendar-outline'), title: t('tabLeave') }}
        />
        <Tab.Screen
          name="ParentProfile"
          component={ProfileScreen}
          options={{ ...tabScreenOptions('person-outline'), title: t('tabProfile') }}
        />
      </Tab.Navigator>
    </ParentProvider>
  );
};

const StudentTabs: React.FC = () => {
  const { t } = useAuth();
  return (
    <StudentProvider>
      <Tab.Navigator>
        <Tab.Screen
          name="StudentHome"
          component={StudentHomeScreen}
          options={{ ...tabScreenOptions('home-outline'), title: t('tabHome'), headerTitle: t('appName') }}
        />
        <Tab.Screen
          name="StudentHomework"
          component={StudentHomeworkScreen}
          options={{ ...tabScreenOptions('document-text-outline'), title: t('tabHomework') }}
        />
        <Tab.Screen
          name="StudentExams"
          component={StudentExamsScreen}
          options={{ ...tabScreenOptions('ribbon-outline'), title: t('tabExams') }}
        />
        <Tab.Screen
          name="StudentNotices"
          component={NoticesEventsScreen}
          options={{ ...tabScreenOptions('megaphone-outline'), title: t('tabNotices') }}
        />
        <Tab.Screen
          name="StudentProfile"
          component={ProfileScreen}
          options={{ ...tabScreenOptions('person-outline'), title: t('tabProfile') }}
        />
      </Tab.Navigator>
    </StudentProvider>
  );
};

const StaffTabs: React.FC = () => {
  const { user, school, t, hasPermission, isModuleEnabled } = useAuth();
  const isSuper = user?.role === 'SUPER_ADMIN' && !school;
  const isLibrarian = user?.role === 'LIBRARIAN';
  const isTeacher = user?.role === 'TEACHER';
  const isAccountant = user?.role === 'ACCOUNTANT';

  const canReadFees = hasPermission('fees:read') && isModuleEnabled('Finance');
  const canReadExams = hasPermission('exams:read') && isModuleEnabled('Examination');
  const canReadStaff = hasPermission('staff:read') && isModuleEnabled('Teacher');
  const canReadLibrary = hasPermission('library:read') && isModuleEnabled('Library');
  const canReadTransport = hasPermission('transport:read') && isModuleEnabled('Transport');
  const canReadStudents = hasPermission('students:read');
  const canReadAttendance = hasPermission('attendance:read');

  if (isSuper) {
    return (
      <Tab.Navigator>
        <Tab.Screen
          name="Home"
          component={StaffHomeScreen}
          options={{ ...tabScreenOptions('speedometer-outline'), title: t('tabHome'), headerTitle: t('appName') }}
        />
        <Tab.Screen
          name="Schools"
          component={SuperAdminSchoolsScreen}
          options={{ ...tabScreenOptions('business-outline'), title: t('totalSchools') }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ ...tabScreenOptions('person-outline'), title: t('tabProfile') }}
        />
      </Tab.Navigator>
    );
  }

  if (isAccountant) {
    return (
      <Tab.Navigator>
        <Tab.Screen
          name="Home"
          component={StaffHomeScreen}
          options={{ ...tabScreenOptions('home-outline'), title: t('tabHome'), headerTitle: t('appName') }}
        />
        {canReadFees ? (
          <Tab.Screen
            name="Fees"
            component={FeesScreen}
            options={{ ...tabScreenOptions('wallet-outline'), title: t('tabFees') }}
          />
        ) : null}
        {canReadStaff ? (
          <Tab.Screen
            name="StaffLeaves"
            component={StaffLeavesScreen}
            options={{ ...tabScreenOptions('briefcase-outline'), title: t('staff') }}
          />
        ) : null}
        {canReadTransport ? (
          <Tab.Screen
            name="Transport"
            component={TransportScreen}
            options={{ ...tabScreenOptions('bus-outline'), title: t('transport') }}
          />
        ) : null}
        <Tab.Screen
          name="More"
          component={MoreHubScreen}
          options={{ ...tabScreenOptions('grid-outline'), title: t('tabMore') }}
        />
      </Tab.Navigator>
    );
  }

  if (isLibrarian) {
    return (
      <Tab.Navigator>
        <Tab.Screen
          name="Home"
          component={StaffHomeScreen}
          options={{ ...tabScreenOptions('home-outline'), title: t('tabHome'), headerTitle: t('appName') }}
        />
        {canReadLibrary ? (
          <Tab.Screen
            name="Library"
            component={LibraryScreen}
            options={{ ...tabScreenOptions('library-outline'), title: t('tabLibrary') }}
          />
        ) : null}
        <Tab.Screen
          name="Notices"
          component={NoticesEventsScreen}
          options={{ ...tabScreenOptions('megaphone-outline'), title: t('tabNotices') }}
        />
        <Tab.Screen
          name="More"
          component={MoreHubScreen}
          options={{ ...tabScreenOptions('grid-outline'), title: t('tabMore') }}
        />
      </Tab.Navigator>
    );
  }

  return (
    <Tab.Navigator>
      <Tab.Screen
        name="Home"
        component={StaffHomeScreen}
        options={{ ...tabScreenOptions('home-outline'), title: t('tabHome'), headerTitle: t('appName') }}
      />
      {canReadStudents ? (
        <Tab.Screen
          name="Students"
          component={StudentsScreen}
          options={{ ...tabScreenOptions('people-outline'), title: t('tabStudents') }}
        />
      ) : null}
      {canReadAttendance ? (
        <Tab.Screen
          name="Attend"
          component={AttendanceScreen}
          options={{ ...tabScreenOptions('checkmark-circle-outline'), title: t('tabAttend') }}
        />
      ) : null}
      {isTeacher ? (
        canReadExams ? (
          <Tab.Screen
            name="Exams"
            component={ExamsScreen}
            options={{ ...tabScreenOptions('ribbon-outline'), title: t('tabExams') }}
          />
        ) : null
      ) : canReadFees ? (
        <Tab.Screen
          name="Fees"
          component={FeesScreen}
          options={{ ...tabScreenOptions('wallet-outline'), title: t('tabFees') }}
        />
      ) : canReadTransport ? (
        <Tab.Screen
          name="Transport"
          component={TransportScreen}
          options={{ ...tabScreenOptions('bus-outline'), title: t('transport') }}
        />
      ) : null}
      <Tab.Screen
        name="More"
        component={MoreHubScreen}
        options={{ ...tabScreenOptions('grid-outline'), title: t('tabMore') }}
      />
    </Tab.Navigator>
  );
};

const StaffNavigator: React.FC = () => {
  const { user, school, t, hasPermission, isModuleEnabled } = useAuth();
  const isPlatformOnly = user?.role === 'SUPER_ADMIN' && !school;

  return (
    <StaffRootStack.Navigator screenOptions={sharedHeaderOptions}>
      <StaffRootStack.Screen name="StaffTabs" component={StaffTabs} options={{ headerShown: false }} />
      {!isPlatformOnly && hasPermission('exams:read') && isModuleEnabled('Examination') ? (
        <StaffRootStack.Screen name="Exams" component={ExamsScreen} options={{ title: t('tabExams') }} />
      ) : null}
      {!isPlatformOnly && hasPermission('staff:read') && isModuleEnabled('Teacher') ? (
        <StaffRootStack.Screen
          name="StaffLeaves"
          component={StaffLeavesScreen}
          options={{ title: `${t('staff')} & ${t('tabLeave')}` }}
        />
      ) : null}
      {!isPlatformOnly && hasPermission('library:read') && isModuleEnabled('Library') ? (
        <StaffRootStack.Screen name="Library" component={LibraryScreen} options={{ title: t('library') }} />
      ) : null}
      {!isPlatformOnly && hasPermission('transport:read') && isModuleEnabled('Transport') ? (
        <StaffRootStack.Screen name="Transport" component={TransportScreen} options={{ title: t('transport') }} />
      ) : null}
      {!isPlatformOnly && hasPermission('hostel:read') && isModuleEnabled('Hostel') ? (
        <StaffRootStack.Screen name="Hostel" component={HostelScreen} options={{ title: t('hostel') }} />
      ) : null}
      <StaffRootStack.Screen name="Notices" component={NoticesEventsScreen} options={{ title: t('notices') }} />
      <StaffRootStack.Screen name="Profile" component={ProfileScreen} options={{ title: t('tabProfile') }} />
    </StaffRootStack.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { bootstrapping, user, sessionError, refreshSession } = useAuth();

  if (bootstrapping) {
    return <LoadingView label="Starting SmartSchool v2…" />;
  }

  return (
    <View style={{ flex: 1 }}>
      {user && sessionError ? (
        <SafeAreaView edges={['top']} style={{ backgroundColor: colors.dangerBg, paddingHorizontal: spacing.md, paddingTop: spacing.xs }}>
          <ErrorBanner message={sessionError} onRetry={() => void refreshSession()} />
        </SafeAreaView>
      ) : null}
      <NavigationContainer>
        {!user ? (
          <AuthStack.Navigator screenOptions={{ headerShown: false }}>
            <AuthStack.Screen name="Login" component={LoginScreen} />
            <AuthStack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
              options={{ headerShown: true, title: 'Reset Password', ...sharedHeaderOptions }}
            />
          </AuthStack.Navigator>
        ) : user.role === 'PARENT' ? (
          <ParentTabs />
        ) : user.role === 'STUDENT' ? (
          <StudentTabs />
        ) : (
          <StaffNavigator />
        )}
      </NavigationContainer>
    </View>
  );
};
