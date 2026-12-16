import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { THEME } from '@/constants/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View style={styles.container}>
        <Text style={styles.title}>This screen doesn't exist.</Text>
        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Return to DancehallEvents.com</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: THEME.bg,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: THEME.ink,
  },
  link: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: THEME.red,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
});
