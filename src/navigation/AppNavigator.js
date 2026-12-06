// src/navigation/AppNavigator.js

import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import OnboardingScreen from '../screens/OnboardingScreen';
import DashboardScreen from '../screens/DashboardScreen';
import AddSubjectScreen from '../screens/AddSubjectScreen';
import SubjectDetailScreen from '../screens/SubjectDetailScreen';
import SettingsScreen from '../screens/SettingsScreen';
import SimulatorScreen from '../screens/SimulatorScreen';
import StatsScreen from '../screens/StatsScreen';
import AchievementsScreen from '../screens/AchievementsScreen';
import SelectividadScreen from '../screens/SelectividadScreen';
import StudyScreen from '../screens/StudyScreen';
import GraduationScreen from '../screens/GraduationScreen';
import CalendarScreen from '../screens/CalendarScreen';
import { loadData } from '../hooks/useStorage';
import { useTheme } from '../theme/ThemeContext';
import withTheme from '../theme/withTheme';

const Stack = createNativeStackNavigator();

// Cada pantalla va envuelta para que se repinte cuando cambia el tema.
const Themed = {
  OnboardingScreen: withTheme(OnboardingScreen),
  DashboardScreen: withTheme(DashboardScreen),
  AddSubjectScreen: withTheme(AddSubjectScreen),
  SubjectDetailScreen: withTheme(SubjectDetailScreen),
  SettingsScreen: withTheme(SettingsScreen),
  SimulatorScreen: withTheme(SimulatorScreen),
  StatsScreen: withTheme(StatsScreen),
  AchievementsScreen: withTheme(AchievementsScreen),
  SelectividadScreen: withTheme(SelectividadScreen),
  StudyScreen: withTheme(StudyScreen),
  GraduationScreen: withTheme(GraduationScreen),
  CalendarScreen: withTheme(CalendarScreen),
};

export default function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState(null);
  const { colors: palette } = useTheme();

  const GradusTheme = React.useMemo(
    () => ({
      ...DarkTheme,
      dark: true,
      colors: {
        ...DarkTheme.colors,
        primary: palette.accent,
        background: palette.black,
        card: palette.black,
        text: palette.textPrimary,
        border: palette.border,
        notification: palette.danger,
      },
    }),
    [palette],
  );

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
          headerShown: false,
          contentStyle: { backgroundColor: palette.black },
          animation: 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="Onboarding" component={Themed.OnboardingScreen} />
        <Stack.Screen name="Dashboard" component={Themed.DashboardScreen} />

        {/* Modales: suben desde abajo */}
        <Stack.Screen
          name="AddSubject"
          component={Themed.AddSubjectScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />
        <Stack.Screen
          name="Study"
          component={Themed.StudyScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />
        <Stack.Screen
          name="Simulator"
          component={Themed.SimulatorScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: true }}
        />

        {/* Navegación push: derecha */}
        <Stack.Screen name="SubjectDetail" component={Themed.SubjectDetailScreen} />
        <Stack.Screen name="Settings" component={Themed.SettingsScreen} />
        <Stack.Screen name="Stats" component={Themed.StatsScreen} />
        <Stack.Screen name="Achievements" component={Themed.AchievementsScreen} />
        <Stack.Screen name="Selectividad" component={Themed.SelectividadScreen} />
        <Stack.Screen name="Graduation" component={Themed.GraduationScreen} />
        <Stack.Screen name="Calendar" component={Themed.CalendarScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
