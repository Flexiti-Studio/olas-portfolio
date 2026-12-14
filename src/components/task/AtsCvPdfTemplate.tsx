import React from 'react';
import { Document, Font, Page, Text, View, StyleSheet, Link } from '@react-pdf/renderer';
import { htmlToText } from '@/lib/career/htmlToText';

// Never split words across lines: ATS parsers read the two halves as separate words.
Font.registerHyphenationCallback((word) => [word]);

const BLUE = '#1a4fa0';
const DARK_BLUE = '#1a3f7a';

const styles = StyleSheet.create({
  page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#000', backgroundColor: '#fff' },
  // Header
  header: { textAlign: 'center', marginBottom: 8 },
  name: { fontSize: 22, fontWeight: 'bold', marginBottom: 2, letterSpacing: 0.5 },
  title: { fontSize: 12, fontWeight: 'bold', fontStyle: 'italic', marginBottom: 3 },
  contactRow: { flexDirection: 'row', justifyContent: 'center', fontSize: 9, marginBottom: 2, gap: 12 },
  linkRow: { flexDirection: 'row', justifyContent: 'center', fontSize: 9, marginBottom: 2, gap: 6 },
  link: { color: BLUE, textDecoration: 'underline' },
  // Section
  sectionDividerTop: { borderTopWidth: 2, borderTopColor: DARK_BLUE, marginBottom: 1 },
  sectionTitle: { fontSize: 11, fontWeight: 'bold', textAlign: 'center', color: BLUE, textTransform: 'uppercase', paddingVertical: 2 }, // No letterSpacing: parsers read it as "E D U C A T I O N"
  sectionDividerBottom: { borderBottomWidth: 2, borderBottomColor: DARK_BLUE, marginTop: 1, marginBottom: 6 },
  // Experience
  expHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 1 },
  expTitleCompany: { flexDirection: 'row', flex: 1 },
  expTitle: { fontWeight: 'bold', fontStyle: 'italic', fontSize: 10 },
  expCompany: { color: BLUE, fontStyle: 'italic', fontSize: 10 },
  expDate: { fontSize: 9, color: '#555', textAlign: 'right' },
  // Bullets
  bullet: { flexDirection: 'row', marginBottom: 2, paddingLeft: 10 },
  bulletPoint: { width: 8, fontSize: 10 },
  bulletText: { flex: 1, lineHeight: 1.4, fontSize: 9.5 },
  // Skills
  skillRow: { marginBottom: 2, fontSize: 9.5, lineHeight: 1.4 },
  // Education
  eduRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 1 },
  eduDegree: { fontWeight: 'bold', fontSize: 10 },
  eduInstitution: { fontSize: 9, color: '#555', fontStyle: 'italic', textAlign: 'right' },
  // Generic
  text: { lineHeight: 1.4, fontSize: 9.5, marginBottom: 4 },
  bold: { fontWeight: 'bold' },
  mb: { marginBottom: 10 },
  certItem: { fontWeight: 'bold', fontSize: 9.5 },
});

function SectionBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.mb}>
      {/* The heading moves to the next page when there is no room for content under it. */}
      <View wrap={false} minPresenceAhead={80}>
        <View style={styles.sectionDividerTop} />
        <Text style={styles.sectionTitle}>{title}</Text>
        <View style={styles.sectionDividerBottom} />
      </View>
      {children}
    </View>
  );
}

export default function AtsCvPdfTemplate({ data }: { data: any }) {
  if (!data) return null;
  const p = data.personal_info || {};

  return (
    <Document title={`${p.name || "CV"} - ${p.title || "CV"}`} author={p.name}>
      <Page size="A4" style={styles.page}>

        {/* ── HEADER ── */}
        <View style={styles.header}>
          <Text style={styles.name}>{p.name}</Text>
          <Text style={styles.title}>{p.title}</Text>
          <View style={styles.contactRow}>
            <Text>{p.email}</Text>
            <Text>{p.phone}</Text>
            <Text>{p.location}</Text>
          </View>
          <View style={styles.linkRow}>
            {[p.linkedin, p.github].filter(Boolean).map((url: string, i: number) => (
              <React.Fragment key={url}>
                {i > 0 && <Text> | </Text>}
                <Link src={url} style={styles.link}>{url}</Link>
              </React.Fragment>
            ))}
          </View>
          {p.portfolio && (
            <View style={styles.linkRow}>
              <Text>Portfolio:</Text>
              <Link src={p.portfolio} style={styles.link}>{p.portfolio}</Link>
            </View>
          )}
        </View>

        {/* ── PROFESSIONAL SUMMARY ── */}
        <SectionBlock title="PROFESSIONAL SUMMARY">
          {Array.isArray(data.summary_bullets) && data.summary_bullets.length > 0 ? (
            data.summary_bullets.map((b: string, i: number) => (
              <View key={i} style={styles.bullet}>
                <Text style={styles.bulletPoint}>•</Text>
                <Text style={styles.bulletText}>{htmlToText(b)}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.text}>{htmlToText(data.summary || "")}</Text>
          )}
          {data.key_outcomes && (
            <Text style={{ fontSize: 9, color: '#444', marginTop: 2 }}>
              <Text style={styles.bold}>Key Outcomes: </Text>{htmlToText(data.key_outcomes)}
            </Text>
          )}
        </SectionBlock>

        {/* ── SKILLS & EXPERTISE ── */}
        <SectionBlock title="SKILLS & EXPERTISE">
          {data.skills?.map((cat: any, i: number) => (
            <Text key={i} style={styles.skillRow}>
              <Text style={styles.bold}>{cat.category}: </Text>{htmlToText(cat.items.join(", "))}
            </Text>
          ))}
        </SectionBlock>

        {/* ── PROFESSIONAL EXPERIENCE ── */}
        <SectionBlock title="PROFESSIONAL EXPERIENCE">
          {data.experience?.map((exp: any, i: number) => (
            <View key={i} style={{ marginBottom: 8 }}>
              <View style={styles.expHeader}>
                <View style={styles.expTitleCompany}>
                  <Text style={styles.expTitle}>{exp.title} </Text>
                  <Text>| </Text>
                  <Text style={styles.expCompany}>{exp.company}</Text>
                </View>
                <Text style={styles.expDate}>{exp.date}{exp.location ? ` | ${exp.location}` : ""}</Text>
              </View>

              {exp.bullets?.map((bullet: string, j: number) => (
                <View key={j} style={styles.bullet}>
                  <Text style={styles.bulletPoint}>•</Text>
                  <Text style={styles.bulletText}>{htmlToText(bullet)}</Text>
                </View>
              ))}

              {exp.technologies && (
                <Text style={{ fontSize: 9, marginTop: 2 }}>
                  <Text style={styles.bold}>Technologies: </Text>{exp.technologies}
                </Text>
              )}
            </View>
          ))}
        </SectionBlock>

        {/* ── PROJECTS ── */}
        {data.projects?.length > 0 && (
          <SectionBlock title="PROJECTS">
            {data.projects.map((project: any, i: number) => (
              <View key={i} style={{ marginBottom: 8 }} wrap={false}>
                <Text style={styles.expTitle}>{project.name}</Text>
                {project.link && <Link src={project.link} style={[styles.link, { fontSize: 9 }]}>{project.link}</Link>}
                {project.bullets?.map((bullet: string, j: number) => (
                  <View key={j} style={styles.bullet}>
                    <Text style={styles.bulletPoint}>•</Text>
                    <Text style={styles.bulletText}>{htmlToText(bullet)}</Text>
                  </View>
                ))}
                {project.technologies && (
                  <Text style={{ fontSize: 9, marginTop: 2 }}>
                    <Text style={styles.bold}>Technologies: </Text>{project.technologies}
                  </Text>
                )}
              </View>
            ))}
          </SectionBlock>
        )}

        {/* ── EDUCATION ── */}
        <SectionBlock title="EDUCATION">
          {data.education?.map((edu: any, i: number) => (
            <View key={i} style={{ marginBottom: 6 }}>
              <View style={styles.eduRow}>
                <Text style={styles.eduDegree}>{edu.degree}</Text>
                <Text style={styles.eduInstitution}>{edu.institution} / {edu.date}</Text>
              </View>
              {edu.coursework && Array.isArray(edu.coursework) && edu.coursework.length > 0 && (
                <View style={{ marginTop: 2 }}>
                  <Text style={{ fontWeight: 'bold', fontSize: 9, marginBottom: 1 }}>Relevant Coursework:</Text>
                  {edu.coursework.map((c: string, ci: number) => (
                    <View key={ci} style={styles.bullet}>
                      <Text style={styles.bulletPoint}>•</Text>
                      <Text style={styles.bulletText}>{c}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ))}
        </SectionBlock>

        {/* ── CERTIFICATIONS ── */}
        {data.certifications && data.certifications.length > 0 && (
          <SectionBlock title="CERTIFICATIONS">
            {data.certifications.map((cert: string, i: number) => (
              <View key={i} style={styles.bullet}>
                <Text style={styles.bulletPoint}>•</Text>
                <Text style={styles.certItem}>{cert}</Text>
              </View>
            ))}
          </SectionBlock>
        )}



      </Page>
    </Document>
  );
}
