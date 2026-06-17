/**
 * fix-expo-imports.js
 * Run once from project root: node fix-expo-imports.js
 * Replaces @expo/vector-icons and expo-router in all .tsx/.ts files
 */

const fs   = require("fs");
const path = require("path");

// ── Icon import builder ───────────────────────────────────────────────────────
function buildIconImports(namesStr) {
  const names = namesStr.split(",").map(s => s.trim()).filter(Boolean);
  return names.map(name => {
    switch (name) {
      case "Ionicons":             return 'import Ionicons from "react-native-vector-icons/Ionicons";';
      case "MaterialCommunityIcons": return 'import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";';
      case "MaterialIcons":        return 'import MaterialIcons from "react-native-vector-icons/MaterialIcons";';
      case "FontAwesome":          return 'import FontAwesome from "react-native-vector-icons/FontAwesome";';
      case "FontAwesome5":         return 'import FontAwesome5 from "react-native-vector-icons/FontAwesome5";';
      default: return `// TODO: replace ${name} from @expo/vector-icons`;
    }
  }).join("\n") + "\n";
}

// ── Calculate relative path to navigation/types from a file ──────────────────
function navTypesPath(filePath) {
  const rel = path.relative(path.dirname(filePath), path.join(process.cwd(), "navigation/types"));
  let p = rel.replace(/\\/g, "/");
  if (!p.startsWith(".")) p = "./" + p;
  return p;
}

// ── Main fixer ────────────────────────────────────────────────────────────────
function fixFile(filePath) {
  let code = fs.readFileSync(filePath, "utf8");
  const original = code;

  // 1. Replace @expo/vector-icons
  code = code.replace(
    /import\s*\{([^}]+)\}\s*from\s*["']@expo\/vector-icons["'];?\n?/g,
    (_, names) => buildIconImports(names)
  );

  // 2. Handle expo-router useRouter
  if (/useRouter/.test(code)) {
    const navPath = navTypesPath(filePath);

    // Remove expo-router import line
    code = code.replace(
      /import\s*\{[^}]*useRouter[^}]*\}\s*from\s*["']expo-router["'];?\n?/g,
      ""
    );

    // Build nav import block
    const navImports =
      `import { useNavigation } from "@react-navigation/native";\n` +
      `import type { NativeStackNavigationProp } from "@react-navigation/native-stack";\n` +
      `import type { RootStackParamList } from "${navPath}";`;

    // Insert after last import line
    const importMatches = [...code.matchAll(/^import .+;$/gm)];
    if (importMatches.length > 0) {
      const last = importMatches[importMatches.length - 1];
      const pos  = last.index + last[0].length;
      code = code.slice(0, pos) + "\n" + navImports + code.slice(pos);
    } else {
      code = navImports + "\n" + code;
    }

    // const router = useRouter() → navigation setup
    code = code.replace(
      /const\s+router\s*=\s*useRouter\(\);/g,
      "type NavProp = NativeStackNavigationProp<RootStackParamList>;\n  const navigation = useNavigation<NavProp>();"
    );

    // router.back() → navigation.goBack()
    code = code.replace(/router\.back\(\)/g, "navigation.goBack()");

    // router.replace("/login") → reset to Login
    code = code.replace(
      /router\.replace\(\s*["']\/login['"]\s*\)/g,
      'navigation.reset({ index: 0, routes: [{ name: "Login" }] })'
    );

    // router.replace("/system-admin/home")
    code = code.replace(
      /router\.replace\(\s*["']\/system-admin\/home['"]\s*\)/g,
      'navigation.reset({ index: 0, routes: [{ name: "SystemAdminHome" }] })'
    );

    // router.push(x) → navigation.navigate(x)
    code = code.replace(/router\.push\(([^)]+)\)/g, "navigation.navigate($1)");

    // router.replace(x) → navigation.reset
    code = code.replace(
      /router\.replace\(([^)]+)\)/g,
      "navigation.reset({ index: 0, routes: [{ name: $1 }] })"
    );
  }

  if (code !== original) {
    fs.writeFileSync(filePath, code, "utf8");
    return true;
  }
  return false;
}

// ── Walk all .tsx/.ts files ───────────────────────────────────────────────────
function walk(dir, results = []) {
  const skip = ["node_modules", ".git", "android", "ios", ".expo"];
  for (const entry of fs.readdirSync(dir)) {
    if (skip.includes(entry)) continue;
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) {
      walk(full, results);
    } else if (/\.(tsx|ts)$/.test(entry) && entry !== "fix-expo-imports.js") {
      results.push(full);
    }
  }
  return results;
}

const root  = process.cwd();
const files = walk(root);
let changed = 0;

for (const f of files) {
  try {
    const didChange = fixFile(f);
    const rel = path.relative(root, f);
    if (didChange) {
      console.log(`✅ Fixed: ${rel}`);
      changed++;
    }
  } catch (e) {
    console.error(`❌ Error in ${f}: ${e.message}`);
  }
}

console.log(`\nDone. ${changed}/${files.length} files changed.`);
console.log("\nNext step: rebuild with  npx react-native run-android");