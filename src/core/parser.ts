import { Section, Binding, Reference, ExternalReference } from './types.js';

// @spec:model.section
const SECTION_REGEX = /^(#{1,6})\s+(.+?)\s*\{#([a-z0-9._-]+)\}\s*$/i;

export function parseMarkdownSections(content: string, file: string): Section[] {
  const sections: Section[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(SECTION_REGEX);
    if (match) {
      sections.push({
        id: match[3],
        file,
        line: i + 1,
        title: match[2].trim(),
      });
    }
  }

  return sections;
}

// @spec:model.ref
const REFERENCE_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;

export function parseMarkdownReferences(content: string, file: string): Reference[] {
  const references: Reference[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    let match;
    const regex = new RegExp(REFERENCE_REGEX.source, 'g');
    while ((match = regex.exec(lines[i])) !== null) {
      const href = match[2];

      if (href.startsWith('#')) {
        // Internal reference: #section-id
        references.push({
          targetId: href.slice(1),
          file,
          line: i + 1,
          isExternal: false,
        });
      } else if (href.includes('.md#')) {
        // External reference: file.md#section-id
        const hashIndex = href.lastIndexOf('#');
        const targetFile = href.slice(0, hashIndex);
        const targetId = href.slice(hashIndex + 1);
        if (targetId) {
          references.push({
            targetId,
            file,
            line: i + 1,
            isExternal: true,
            targetFile,
          });
        }
      }
    }
  }

  return references;
}

// @spec:model.binding
const BINDING_REGEX = /@spec:([a-z0-9._-]+)/gi;

export function parseBindings(content: string, file: string): Binding[] {
  const bindings: Binding[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    let match;
    const regex = new RegExp(BINDING_REGEX.source, 'gi');
    while ((match = regex.exec(lines[i])) !== null) {
      bindings.push({
        sectionId: match[1],
        file,
        line: i + 1,
        content: lines[i].trim(),
      });
    }
  }

  return bindings;
}

// External reference: [Link Text](external:https://...)
const EXTERNAL_REF_REGEX = /\[([^\]]+)\]\(external:(https?:\/\/[^)]+)\)/g;

export function parseExternalReferences(content: string, file: string): ExternalReference[] {
  const refs: ExternalReference[] = [];
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    let match;
    const regex = new RegExp(EXTERNAL_REF_REGEX.source, 'g');
    while ((match = regex.exec(lines[i])) !== null) {
      refs.push({
        linkText: match[1],
        url: match[2],
        file,
        line: i + 1,
      });
    }
  }

  return refs;
}
