import { Tabs } from "expo-router";
import { CalendarDays, Home, Tag, UserRound } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { FloatingTabBar } from "@/components/FloatingTabBar";
import { colors } from "@/theme";

export default function TabsLayout() {
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: false,
        sceneStyle: styles.scene,
        // Each tab fades itself in. A navigator animation would also move
        // the floating pill, which should stay put.
        animation: "none",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused, size }) => (
            <Home
              color={color}
              size={size}
              strokeWidth={focused ? 2.6 : 1.8}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="deals"
        options={{
          title: "Deals",
          tabBarIcon: ({ color, focused, size }) => (
            <Tag
              color={color}
              size={size}
              strokeWidth={focused ? 2.6 : 1.8}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: "Events",
          tabBarIcon: ({ color, focused, size }) => (
            <CalendarDays
              color={color}
              size={size}
              strokeWidth={focused ? 2.6 : 1.8}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused, size }) => (
            <UserRound
              color={color}
              size={size}
              strokeWidth={focused ? 2.6 : 1.8}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          // Not `href: null`: since SDK 58 that marks the tab hidden, and the
          // router redirects away from a hidden tab as soon as it is focused,
          // so the Search chip did nothing. FloatingTabBar only draws the
          // four base tabs plus the chip, so this tab never gets a button.
          title: "Search",
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  scene: {
    backgroundColor: colors.background,
  },
});
