// src/navigation/AppNavigator.js

import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import OnboardingScreen    from '../screens/OnboardingScreen';
import DashboardScreen     from '../screens/DashboardScreen';
import AddSubjectScreen    from '../screens/AddSubjectScreen';
import SubjectDetailScreen from '../screens/SubjectDetailScreen';
import SettingsScreen      from '../screens/SettingsScreen';
import SimulatorScreen     from '../screens/SimulatorScreen';
import StatsScreen         from '../screens/StatsScreen';
import AchievementsScreen  from '../screens/AchievementsScreen';
import SelectividadScreen  from '../screens/SelectividadScreen';
import StudyScreen         from '../screens/StudyScreen';
import GraduationScreen    from '../screens/GraduationScreen';
import CalendarScreen      from '../screens/CalendarScreen';
import { loadData }        from '../hooks/useStorage';
import palette from '../theme/colors';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState(null);

  const GradusTheme = React.useMemo(() => ({
    ...DarkTheme,
    dark: true,
    colors: {
      ...DarkTheme.colors,
      primary:      palette.accent,
      background:   palette.black,
      card:         palette.black,
      text:         palette.textPrimary,
      border:       palette.border,
      notification: palette.danger,
    },
  }), []);

  useEffect(() => {
    const checkOnboarding = async () => {
      const profile = await loadData('userProfile');
      setInitialRoute(profile?.onboardingComplete ? 'Dashboard' : 'Onboarding');
    };
    checkOnboarding();
  }, []);

  if (!initialRoute) {
    return <View style={{ flex: 1, backgroundColor: palette.black }} />;
  }

  return (
    <NavigationContainer theme={GradusTheme}>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown:  false,
          contentStyle: { backgroundColor: palette.black },
          animation:    'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="Onboarding"   component={OnboardingScreen} />
        <Stack.Screen name="Dashboard"    component={DashboardScreen} />

        {/* Modales: suben desde abajo */}
        <Stack.Screen
          name="AddSubject"
          component={AddSubjectScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />
        <Stack.Screen
          name="Study"
          component={StudyScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />
        <Stack.Screen
          name="Simulator"
          component={SimulatorScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />

        {/* Navegación push: derecha */}
        <Stack.Screen name="SubjectDetail" component={SubjectDetailScreen} />
        <Stack.Screen name="Settings"      component={SettingsScreen} />
        <Stack.Screen name="Stats"         component={StatsScreen} />
        <Stack.Screen name="Achievements"  component={AchievementsScreen} />
        <Stack.Screen name="Selectividad"  component={SelectividadScreen} />
        <Stack.Screen name="Graduation"    component={GraduationScreen} />
        <Stack.Screen name="Calendar"      component={CalendarScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}