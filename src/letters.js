// A to Z with wrap-around, for initials entry.
export const nextLetter = (c, dir) => String.fromCharCode(((c.charCodeAt(0) - 65 + dir + 26) % 26) + 65);
