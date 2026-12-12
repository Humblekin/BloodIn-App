// BloodIn — create account
import React, { useRef } from 'react';
import { View, Text, StyleSheet, Keyboard, Pressable, Alert, type TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Lock, User, Check } from 'lucide-react-native';

import { Screen } from '../../components/layout/Screen';
import { Header } from '../../components/layout/Header';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { SafetyNotice } from '../../components/safety/SafetyNotice';
import { signUpSchema, type SignUpFormData } from '../../utils/validation';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { Colors } from '../../constants/colors';
import { FontFamily, FontSize } from '../../constants/typography';
import { Spacing } from '../../constants/spacing';

interface CustomCheckboxProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
  error?: string;
}

const CustomCheckbox = ({ value, onValueChange, label, error }: CustomCheckboxProps) => (
  <View style={checkboxStyles.container}>
    <Pressable
      onPress={() => onValueChange(!value)}
      style={checkboxStyles.pressable}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      accessibilityHint={error}
      hitSlop={4}
    >
      <View style={checkboxStyles.row}>
        <View style={[
          checkboxStyles.box,
          value && checkboxStyles.boxChecked,
          error && checkboxStyles.boxError,
        ]}>
          {value ? <Check size={15} color={Colors.white} strokeWidth={3} /> : null}
        </View>
        <Text style={checkboxStyles.label}>{label}</Text>
      </View>
    </Pressable>
    {error ? <Text style={checkboxStyles.errorText}>{error}</Text> : null}
  </View>
);

const checkboxStyles = StyleSheet.create({
  container: {
    gap: Spacing['2xs'],
  },
  pressable: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderWidth: 1.5,
    borderColor: Colors.border.dark,
    borderRadius: 6,
    backgroundColor: Colors.background.elevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boxChecked: {
    backgroundColor: Colors.primary.DEFAULT,
    borderColor: Colors.primary.DEFAULT,
  },
  boxError: {
    borderColor: Colors.semantic.critical.DEFAULT,
  },
  label: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    lineHeight: 21,
    color: Colors.dark.secondary,
  },
  errorText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    lineHeight: 18,
    color: Colors.semantic.critical.DEFAULT,
    marginLeft: 36,
  },
});

export default function RegisterScreen() {
  const router = useRouter();
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);
  const confirmPasswordInputRef = useRef<TextInput>(null);
  const { signUp, isLoading, error, clearError } = useAuthStore();

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
      confirmPassword: '',
      accountType: 'individual',
      ageConfirmed: false as true,
      safetyAcknowledged: false as true,
    },
  });

  const onSubmit = async (data: SignUpFormData) => {
    Keyboard.dismiss();
    clearError();
    const result = await signUp(data.email, data.password, data.displayName, data.ageConfirmed);

    if (result.error) {
      Alert.alert('Registration Failed', result.error.message);
    } else {
      Alert.alert(
        'Registration Successful',
        'Please check your email to verify your account if required.',
        [{ text: 'OK', onPress: () => router.replace('/(auth)/login') }]
      );
    }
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

          <View style={styles.header}>
            <Text style={styles.eyebrow}>FIND YOUR PEOPLE</Text>
            <Text style={styles.title}>Create an account</Text>
            <Text style={styles.subtitle}>Join a network where people show up for one another.</Text>
          </View>

          <View style={styles.form}>
            <Controller
              control={control}
              name="displayName"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Full Name / Display Name"
                  placeholder="Your name"
                  autoCapitalize="words"
                  autoComplete="name"
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                  leftIcon={<User size={19} color={Colors.dark.tertiary} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.displayName?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  ref={emailInputRef}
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
                  placeholder="Create a strong password"
                  secureTextEntry
                  autoComplete="new-password"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                  leftIcon={<Lock size={19} color={Colors.dark.tertiary} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.password?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  ref={confirmPasswordInputRef}
                  label="Confirm Password"
                  placeholder="Repeat your password"
                  secureTextEntry
                  autoComplete="new-password"
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit(onSubmit)}
                  leftIcon={<Lock size={19} color={Colors.dark.tertiary} />}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.confirmPassword?.message}
                />
              )}
            />

            <View style={styles.safetySection}>
              <Controller
                control={control}
                name="ageConfirmed"
                render={({ field: { onChange, value } }) => (
                  <CustomCheckbox
                    value={value}
                    onValueChange={onChange}
                    label="I confirm that I am 18 years old or older."
                    error={errors.ageConfirmed?.message}
                  />
                )}
              />

              <View style={styles.legalLinks}>
                <Text style={styles.legalLinksLabel}>Review BloodIn's draft documents:</Text>
                <View style={styles.legalLinksRow}>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="Terms of Use"
                    onPress={() => router.push('/legal?document=terms')}
                    hitSlop={6}
                    style={styles.legalLinkTouch}
                  >
                    <Text style={styles.legalLink}>Terms of Use</Text>
                  </Pressable>
                  <Text style={styles.legalSeparator}>·</Text>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel="Privacy Notice"
                    onPress={() => router.push('/legal?document=privacy')}
                    hitSlop={6}
                    style={styles.legalLinkTouch}
                  >
                    <Text style={styles.legalLink}>Privacy Notice</Text>
                  </Pressable>
                </View>
              </View>

              <SafetyNotice type="registration" />

              <Controller
                control={control}
                name="safetyAcknowledged"
                render={({ field: { onChange, value } }) => (
                  <CustomCheckbox
                    value={value}
                    onValueChange={onChange}
                    label="I understand that BloodIn is a connection platform and does not provide medical services."
                    error={errors.safetyAcknowledged?.message}
                  />
                )}
              />
            </View>

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.footer}>
            <Button
              title="Create account"
              onPress={handleSubmit(onSubmit)}
              size="lg"
              fullWidth
              isLoading={isLoading}
              style={styles.submitButton}
            />
            <View style={styles.accountPrompt}>
              <Text style={styles.accountPromptText}>Already have an account?</Text>
              <Button
                title="Log in"
                variant="ghost"
                size="sm"
                onPress={() => router.push('/(auth)/login')}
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
    marginBottom: Spacing['2xl'],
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
  header: {
    marginBottom: Spacing.xl,
  },
  eyebrow: {
    color: Colors.primary.DEFAULT,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.xs,
    letterSpacing: 1.1,
    marginBottom: Spacing.sm,
  },
  title: {
    color: Colors.dark.DEFAULT,
    fontFamily: FontFamily.bold,
    fontSize: FontSize['2xl'],
    lineHeight: 38,
    letterSpacing: -0.8,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    color: Colors.dark.secondary,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 23,
    maxWidth: 360,
  },
  form: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  safetySection: {
    marginTop: Spacing.sm,
    gap: Spacing.md,
  },
  legalLinks: {
    paddingHorizontal: Spacing.xs,
  },
  legalLinksLabel: {
    color: Colors.dark.secondary,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    marginBottom: Spacing['2xs'],
  },
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  legalLinkTouch: {
    minHeight: 36,
    justifyContent: 'center',
  },
  legalLink: {
    color: Colors.primary.dark,
    fontFamily: FontFamily.semibold,
    fontSize: FontSize.sm,
    textDecorationLine: 'underline',
  },
  legalSeparator: {
    color: Colors.dark.tertiary,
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
    paddingTop: Spacing.sm,
  },
  submitButton: {
    borderRadius: 16,
  },
  accountPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginTop: Spacing.xs,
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
