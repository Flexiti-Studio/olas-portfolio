import React from 'react';
import { Document, Font, Link, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { letterParagraphs } from '@/lib/career/htmlToText';
import type { LetterContact } from './CoverLetterPreview';

// Never split words across lines.
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: { padding: 48, fontFamily: 'Helvetica', fontSize: 11, color: '#000', backgroundColor: '#fff', lineHeight: 1.6 },
  header: { borderBottomWidth: 1, borderBottomColor: '#1a3f7a', paddingBottom: 10, marginBottom: 24 },
  name: { fontSize: 18, fontWeight: 'bold', lineHeight: 1.3 },
  contact: { fontSize: 9.5, lineHeight: 1.5 },
  link: { color: '#1a4fa0', textDecoration: 'underline' },
  paragraph: { marginBottom: 12 },
});

export default function CoverLetterPdfTemplate({ content, contact }: { content: string; contact?: LetterContact }) {
  if (!content) return null;
  const links = [contact?.portfolio, contact?.linkedin, contact?.github].filter((url): url is string => Boolean(url));

  return (
    <Document title={contact?.name ? `${contact.name} - Cover Letter` : 'Cover Letter'} author={contact?.name}>
      <Page size="A4" style={styles.page}>
        {contact?.name && (
          <View style={styles.header}>
            <Text style={styles.name}>{contact.name}</Text>
            <Text style={styles.contact}>
              {[contact.email, contact.phone, contact.location].filter(Boolean).join('  |  ')}
            </Text>
            {links.map((url) => (
              <Link key={url} src={url} style={[styles.contact, styles.link]}>{url}</Link>
            ))}
          </View>
        )}
        {letterParagraphs(content).map((paragraph, i) => (
          <Text key={i} style={styles.paragraph}>{paragraph}</Text>
        ))}
      </Page>
    </Document>
  );
}
