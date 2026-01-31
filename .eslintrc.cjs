module.exports = {
    "env": {
        "commonjs": true,
        "es2021": true,
        "node": true
    },
    "extends": [
        "google"
    ],
    "parser": "@typescript-eslint/parser",
    "parserOptions": {
        "ecmaVersion": "latest"
    },
    "plugins": [
        "@typescript-eslint"
    ],
    "rules": {
        "capitalized-comments": "off",
        "no-unused-vars": "error",
        "no-void": "off",
        "new-cap": "off",
        "indent": ["error", 2]
    }
}
