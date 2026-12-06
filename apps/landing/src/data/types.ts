import type { ImageMetadata } from 'astro';
import type { LogoId } from './logos';

/** Shared shapes for every data module. Keep this file free of copy. */

export interface TreeNode {
  name: string;
  note?: string;
  tag?: string;
  logo?: LogoId;
  children?: TreeNode[];
}

export interface NavLink {
  label: string;
  href: string;
}

export interface Heading {
  id: string;
  title: string;
  lead?: string;
}

export interface InstallCommand {
  id: string;
  logo: LogoId;
  label: string;
  command: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface Logo {
  name: string;
  light: ImageMetadata;
  dark: ImageMetadata;
  /** Draw on a light tile in dark mode when the artwork has no dark variant. */
  tile: boolean;
}
