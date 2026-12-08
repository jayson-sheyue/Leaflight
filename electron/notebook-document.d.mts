import type {NoteBook} from './annotations.mjs';
export type PDFOptions={mode:'book'|'notebook';locale:'zh'|'en'|'ja';readings:boolean;ids?:string[];group?:'chapter'|'kind'};
export function renderPDFHtml(book:NoteBook,options:PDFOptions):string;
export function validateOptions(options:unknown):PDFOptions;
