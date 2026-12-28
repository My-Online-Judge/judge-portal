import type { Language } from '@/types/language'

/** The compile command as a contestant would type it: file names in place of the judge's path placeholders. */
export function compileCommandOf(lang: Pick<Language, 'compileCommand' | 'srcName' | 'exeName'>): string {
    if (!lang.compileCommand) return '-'
    return lang.compileCommand
        .replaceAll('{src_path}', lang.srcName)
        .replaceAll('{exe_path}', lang.exeName)
        .replaceAll('{exe_dir}', '.')
}
