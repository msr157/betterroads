import { StyleSheet, Text, type TextProps } from 'react-native';
import { theme, typography } from '@/theme';
import { sanitizeAuthError } from '@/auth';

type Props = TextProps & {
  children: string;
  fallback?: string;
};

/** Brand-aligned error line that never shows SQL/ORM leaks. */
export function ErrorText({ children, fallback, style, ...rest }: Props) {
  const message = sanitizeAuthError(children, fallback ?? 'Something went wrong. Please try again.');
  return (
    <Text {...rest} style={[styles.text, style]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    ...typography.body,
    color: theme.danger,
    fontSize: 13,
    lineHeight: 18,
  },
});
