import { expect, it } from 'vitest'
import { compileCommandOf } from '../compileCommand'

it('puts file names in place of the placeholders', () => {
    expect(compileCommandOf({ compileCommand: '/usr/bin/g++ {src_path} -lm -o {exe_path}', srcName: 'main.cpp', exeName: 'main' })).toBe('/usr/bin/g++ main.cpp -lm -o main')
    expect(compileCommandOf({ compileCommand: '/usr/bin/javac {src_path} -d {exe_dir}', srcName: 'Main.java', exeName: 'Main' })).toBe('/usr/bin/javac Main.java -d .')
})

it('shows a dash for a language that has no compile command', () => {
    expect(compileCommandOf({ compileCommand: null as never, srcName: 'a.php', exeName: 'a.php' })).toBe('-')
})
