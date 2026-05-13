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

  // Tema forzado para React Navigation (Soluciona colores en pestañas)
  const GradusTheme = React.useMemo(() => ({
    ...DarkTheme, // Hereda fonts y propiedades internas para evitar el crash
    dark: true,
    colors: {
      ...DarkTheme.colors, // Hereda colores por defecto
      primary: palette.accent,
      background: palette.black,
      card: palette.black,
      text: palette.textPrimary,
      border: palette.border,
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
          animation:    'fade_from_bottom',
        }}
      >
        <Stack.Screen name="Onboarding"   component={OnboardingScreen} />
        <Stack.Screen name="Dashboard"    component={DashboardScreen} />
        <Stack.Screen name="AddSubject"   component={AddSubjectScreen}    options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="SubjectDetail" component={SubjectDetailScreen} options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Settings"     component={SettingsScreen}      options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Simulator"    component={SimulatorScreen}     options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Stats"        component={StatsScreen}         options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Achievements" component={AchievementsScreen}  options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Selectividad" component={SelectividadScreen}  options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Study"        component={StudyScreen}         options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Graduation"   component={GraduationScreen}    options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="Calendar"     component={CalendarScreen}      options={{ animation: 'slide_from_right' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}