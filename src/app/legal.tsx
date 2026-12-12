import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Header } from '@/components/layout/Header';
import { LEGAL_DOCUMENTS, type LegalDocumentKey } from '@/features/legal/legalDocuments';
import { Colors } from '@/constants/colors';
import { FontFamily, FontSize, LineHeight } from '@/constants/typography';
import { Spacing } from '@/constants/spacing';

function isLegalDocumentKey(value: unknown): value is LegalDocumentKey {
  return value === 'terms' || value === 'privacy';
}

type DocumentBlock =
  | { type: 'heading' | 'paragraph'; text: string; key: number }
  | { type: 'listItem'; text: string; key: number };

function parseDocument(content: string): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];
  let paragraphLines: string[] = [];
  let key = 0;

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    blocks.push({ type: 'paragraph', text: paragraphLines.join(' '), key: key++ });
    paragraphLines = [];
  };

  content.split(/\r?\n/).forEach((line) => {
    if (/^# /.test(line)) {
      flushParagraph();
      return;
    }
    const heading = line.match(/^##\s+(.*)$/);
    if (heading) {
      flushParagraph();
      blocks.push({ type: 'heading', text: heading[1], key: key++ });
      return;
    }
    const listItem = line.match(/^[-*]\s+(.*)$/);
    if (listItem) {
      flushParagraph();
      blocks.push({ type: 'listItem', text: listItem[1], key: key++ });
      return;
    }
    if (!line.trim()) {
      flushParagraph();
      return;
    }
    paragraphLines.push(line.trim());
  });

  flushParagraph();
  return blocks;
}

function renderInlineMarkdown(text: string) {
  const parts: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith('**')) {
      parts.push(
        <Text key={`bold-${match.index}`} style={styles.inlineBold}>
          {token.slice(2, -2)}
        </Text>,
      );
    } else {
      const label = token.match(/^\[([^\]]+)\]/)?.[1] ?? token;
      parts.push(label);
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export default function LegalScreen() {
  const params = useLocalSearchParams<{ document?: string }>();
  const { width } = useWindowDimensions();
  const initialDocument = isLegalDocumentKey(params.document) ? params.document : 'terms';
  const [selectedDocument, setSelectedDocument] = useState<LegalDocumentKey>(initialDocument);
  const document = LEGAL_DOCUMENTS[selectedDocument];
  const blocks = parseDocument(document.content);
  const horizontalPadding = width < 360 ? Spacing.lg : Spacing['2xl'];

  return (
    <View style={styles.container}>
      <Header title="Legal" showBack variant="brand" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: horizontalPadding }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={styles.draftNotice}
          accessibilityRole="alert"
          accessibilityLabel="Draft for review. These documents are drafts, not final legal terms."
        >
          <Text style={styles.draftTitle} accessibilityRole="header">Draft for review</Text>
          <Text style={styles.draftText}>
            These documents are drafts, not final legal terms. They are shown for
            information and are not being presented for acceptance.
          </Text>
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {(['terms', 'privacy'] as const).map((key) => {
            const isSelected = selectedDocument === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={key === 'terms' ? 'Terms of Use' : 'Privacy Notice'}
                accessibilityHint={`Show the ${key === 'terms' ? 'Terms of Use' : 'Privacy Notice'} document`}
                onPress={() => setSelectedDocument(key)}
                style={[styles.tab, isSelected && styles.tabSelected]}
              >
                <Text style={[styles.tabText, isSelected && styles.tabTextSelected]}>
                  {key === 'terms' ? 'Terms of Use' : 'Privacy Notice'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.documentHeader}>
          <Text style={styles.documentTitle} accessibilityRole="header">{document.title}</Text>
          <Text style={styles.documentMeta}>Operator: Abdul-Hakim Abdul-Rauf · Pilot: Tamale, Ghana</Text>
        </View>

        <View style={styles.documentBody}>
          {blocks.map((block) => {
            if (block.type === 'heading') {
              return (
                <Text key={block.key} style={styles.sectionTitle} accessibilityRole="header">
                  {renderInlineMarkdown(block.text)}
                </Text>
              );
            }
            if (block.type === 'listItem') {
              return (
                <View key={block.key} style={styles.listItem}>
                  <Text style={styles.bullet} accessible={false}>•</Text>
                  <Text selectable style={[styles.paragraph, styles.listText]}>
                    {renderInlineMarkdown(block.text)}
                  </Text>
                </View>
              );
            }
            return (
              <Text key={block.key} selectable style={styles.paragraph}>
                {renderInlineMarkdown(block.text)}
              </Text>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.DEFAULT,
  },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing['5xl'],
  },
  draftNotice: {
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    borderRadius: 14,
    backgroundColor: Colors.semantic.warning.light,
    borderLeftWidth: 4,
    borderColor: Colors.semantic.warning.DEFAULT,
  },
  draftTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.base,
    color: Colors.semantic.warning.dark,
    marginBottom: Spacing.xs,
  },
  draftText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: LineHeight.md,
    color: Colors.semantic.warning.dark,
  },
  tabs: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    marginBottom: Spacing.xl,
    borderRadius: 14,
    backgroundColor: Colors.background.secondary,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabSelected: {
    borderColor: Colors.border.DEFAULT,
    backgroundColor: Colors.surface.DEFAULT,
  },
  tabText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.dark.secondary,
  },
  tabTextSelected: {
    color: Colors.primary.dark,
  },
  documentTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.xl,
    lineHeight: LineHeight.xl,
    color: Colors.dark.DEFAULT,
    marginBottom: Spacing.xs,
  },
  documentHeader: {
    paddingBottom: Spacing.lg,
    marginBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.DEFAULT,
  },
  documentMeta: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    lineHeight: LineHeight.sm,
    color: Colors.dark.tertiary,
  },
  documentBody: {
    paddingBottom: Spacing.lg,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: FontSize.md,
    lineHeight: LineHeight.md,
    color: Colors.dark.DEFAULT,
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  paragraph: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    lineHeight: 27,
    color: Colors.dark.secondary,
    marginBottom: Spacing.lg,
  },
  inlineBold: {
    fontFamily: FontFamily.bold,
    color: Colors.dark.DEFAULT,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: Spacing.xs,
  },
  bullet: {
    width: 20,
    paddingTop: 1,
    fontFamily: FontFamily.medium,
    fontSize: FontSize.base,
    lineHeight: 27,
    color: Colors.primary.DEFAULT,
  },
  listText: {
    flex: 1,
    marginBottom: Spacing.sm,
  },
});
