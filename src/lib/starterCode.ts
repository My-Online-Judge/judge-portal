import type { Language } from '@/types/language'

const python = `def main():
    pass  # Write your solution here.


if __name__ == "__main__":
    main()
`

const templates = new Map([
    ['c', `#include <stdio.h>

int main(void) {
    // Write your solution here.
    return 0;
}
`],
    ['cpp', `#include <iostream>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    // Write your solution here.
    return 0;
}
`],
    ['java', `public class Main {
    public static void main(String[] args) {
        // Write your solution here.
    }
}
`],
    ['go', `package main

func main() {
    // Write your solution here.
}
`],
    ['python', python],
    ['python2', python],
    ['python3', python],
    ['javascript', `function main() {
    // Write your solution here.
}

main();
`],
    ['php', `<?php

function main() {
    // Write your solution here.
}

main();
`],
])

export function starterCodeFor(language: Language): string {
    return templates.get(language.identifier) ?? templates.get(language.editorFormat) ?? ''
}
