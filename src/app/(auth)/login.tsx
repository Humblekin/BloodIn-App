// BloodIn — sign in
import React, { useRef } from 'react';
import { View, Text, StyleSheet, Keyboard, Alert, type TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Lock } from 'lucide-react-native';

import { Screen } from '../../components/layout/Screen';
import { Header } from '../../components/layout/Header';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { signInSchema, type SignInFormData } from '../../utils/validation';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { Colors } from '../../constants/colors';
import { FontFamily, FontSize } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';

export default function LoginScreen() {
  const router = useRouter();
  const passwordInputRef = useRef<TextInput>(null);
  const { signIn, isLoading, error, clearError } = useAuthStore();

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: SignInFormData) => {
    Keyboard.dismiss();
    clearError();
    const result = await signIn(data.email, data.password);

    if (result.error) {
      Alert.alert('Login Failed', result.error.message);
    }
  };

  const openPasswordReset = () => {
    const email = watch('email').trim();
    router.push(email
      ? `/(auth)/reset-password?email=${encodeURIComponent(email)}`
      : '/(auth)/reset-password');
  };

  return (
    <View style={styles.page}>
      <Header showBack />
      <Screen
        scrollable
        padding
        safeArea="bottom"
        keyboardAvoiding
        backgroundColor="#FCF8F6"
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.content}>
          <View style={styles.brandLine}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>B</Text>
            </View>
            <Text style={styles.brandName}>BloodIn</Text>
            <View style={styles.brandRule} />
          </View>

          <View style={styles.intro}>
            <Text style={styles.eyebrow}>CONNECTION, WHEN IT MATTERS</Text>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to reconnect with your BloodIn network.</Text>
          </View>

          <View style={styles.form}>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email"
                  placeholder="name@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  leftIcon={<Mail size={19} color={Colors.dark.tertiary} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  ref={passwordInputRef}
                  label="Password"
                  placeholder="Enter your password"
                  secureTextEntry
                  autoComplete="current-password"
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit(onSubmit)}
                  leftIcon={<Lock size={19} color={Colors.dark.tertiary} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.password?.message}
                />
              )}
            />

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <Button
              title="Forgot password?"
              variant="ghost"
              onPress={openPasswordReset}
              style={styles.forgotPassword}
              textStyle={styles.forgotPasswordText}
            />
          </View>

          <View style={styles.footer}>
            <Button
              title="Log in"
              onPress={handleSubmit(onSubmit)}
              size="lg"
              fullWidth
              isLoading={isLoading}
              style={styles.submitButton}
            />
            <View style={styles.accountPrompt}>
              <Text style={styles.accountPromptText}>New to BloodIn?</Text>
              <Button
                title="Create an account"
                variant="ghost"
                size="sm"
                onPress={() => router.push('/(auth)/register')}
                style={styles.accountLink}
                textStyle={styles.accountLinkText}
              />
            </View>
          </View>
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#FCF8F6',
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  brandLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing['3xl'],
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: Colors.primary.DEFAULT,
    borderWidth: 1,
    borderColor: Colors.primary.light,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: Colors.white,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
  },
  brandName: {
    color: Colors.primary.dark,
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    letterSpacing: 0.15,
  },
  brandRule: {
    height: 1,
    flex: 1,
    marginLeft: Spacing.sm,
    backgroundColor: '#EADBD8',
  },
  intro: {
    marginBottom: Spacing['2xl'],
  },
  eyebrow: {
    color: Colors.primary.DEFAULT,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: 1.15,
    marginBottom: Spacing.sm,
  },
  title: {
    color: Colors.dark.DEFAULT,
    fontFamily: FontFamily.bold,
    fontSize: FontSize['3xl'],
    lineHeight: 42,
    letterSpacing: -0.8,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    color: Colors.dark.secondary,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 23,
    maxWidth: 340,
  },
  form: {
    gap: Spacing.lg,
  },
  forgotPassword: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 0,
    marginTop: -Spacing.sm,
  },
  forgotPasswordText: {
    fontFamily: FontFamily.semibold,
  },
  errorBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6B9BD',
    backgroundColor: '#F8E9E9',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  errorText: {
    color: Colors.semantic.critical.dark,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: Spacing['3xl'],
  },
  submitButton: {
    borderRadius: 16,
  },
  accountPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: Spacing.md,
  },
  accountPromptText: {
    color: Colors.dark.secondary,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
  },
  accountLink: {
    minHeight: 44,
    paddingHorizontal: Spacing.xs,
  },
  accountLinkText: {
    fontFamily: FontFamily.semibold,
  },
});
