import type {MetadataRoute} from 'next';
import {canonical} from '@/lib/seo';
// noindex pages must remain crawlable so their robots directive is visible.
// Authentication, never robots.txt, protects private resources.
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',allow:'/'},sitemap:canonical('/sitemap.xml')};}
