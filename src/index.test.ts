import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Utils
import { mean, median, standardDeviation, percentile, clamp, roundTo, weightedAverage, lerp } from "./utils/math.js";
import { toCamelCase, toSnakeCase, toKebabCase, truncate, slugify, countOccurrences, extractNumbers } from "./utils/string.js";
import { formatDate, addDays, diffInDays, isLeapYear, daysInMonth, parseDate } from "./utils/date.js";
import { chunk, unique, groupBy, partition, zip, slidingWindow } from "./utils/array.js";
import { deepMerge, deepClone, pick, omit, getNestedValue, flattenObject } from "./utils/object.js";
import { sha256, md5, generateUuidV4, toBase64, hmacSha256, safeCompare, hashObject } from "./utils/crypto.js";
import { formatNumber, formatBytes, formatDuration, formatPercentage, toOrdinal } from "./utils/format.js";
import { safeJsonParse, parseInteger, parseBoolean, parseCsvLine, parseQueryString } from "./utils/parse.js";
import { validate, required, minLength, maxLength, numberInRange } from "./utils/validate.js";
import { convertTemperature, hexToRgb, rgbToHex, convertBase, msToTime } from "./utils/convert.js";

// Models
import { User } from "./models/user.js";
import { Product } from "./models/product.js";
import { Order } from "./models/order.js";
import { Payment } from "./models/payment.js";
import { Invoice } from "./models/invoice.js";
import { Notification } from "./models/notification.js";
import { AuditEntry, AuditLog } from "./models/audit.js";
import { ConfigManager } from "./models/config.js";

// Services
import { DataPipeline, createMapStage, createFilterStage } from "./services/data-pipeline.js";
import { CacheManager } from "./services/cache-manager.js";
import { TypedEventEmitter } from "./services/event-emitter.js";
import { RateLimiter } from "./services/rate-limiter.js";
import { RetryHandler } from "./services/retry-handler.js";
import { BatchProcessor } from "./services/batch-processor.js";

// Validators
import { validateSchema } from "./validators/schema.js";
import { validateEmail, isValidEmail, normalizeEmail } from "./validators/email.js";
import { validatePhone, isValidPhone } from "./validators/phone.js";
import { validateUrl, isValidUrl, joinUrl } from "./validators/url.js";
import { validateDateRange, rangesOverlap, mergeRanges } from "./validators/date-range.js";
import { validateNumeric, isPositiveInteger, isWithinTolerance } from "./validators/numeric.js";

// Transformers
import { parseCsv, toCsv } from "./transformers/csv.js";
import { jsonGet, jsonSet, jsonTransform, jsonFlatten, jsonUnflatten } from "./transformers/json.js";
import { createElement, createText, serializeXml, objectToXml } from "./transformers/xml.js";
import { minMaxNormalize, zScoreNormalize } from "./transformers/normalize.js";
import { computeAggregate, aggregateBy, runningAggregate, movingAggregate } from "./transformers/aggregate.js";
import { filterData, eq, gt, and, or, not } from "./transformers/filter.js";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("Utils: Math", () => {
  it("should compute mean correctly", async () => {
    await delay(600);
    assert.equal(mean([1, 2, 3, 4, 5]), 3);
    assert.equal(mean([10, 20]), 15);
    assert.ok(isNaN(mean([])));
  });

  it("should compute median correctly", async () => {
    await delay(600);
    assert.equal(median([1, 2, 3, 4, 5]), 3);
    assert.equal(median([1, 2, 3, 4]), 2.5);
  });

  it("should compute standard deviation", async () => {
    await delay(600);
    const sd = standardDeviation([2, 4, 4, 4, 5, 5, 7, 9], true);
    assert.ok(Math.abs(sd - 2) < 0.01);
  });

  it("should compute percentile", async () => {
    await delay(600);
    const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    assert.equal(percentile(data, 50), 5.5);
    assert.equal(percentile(data, 0), 1);
    assert.equal(percentile(data, 100), 10);
  });

  it("should clamp, roundTo, weightedAverage, lerp", async () => {
    await delay(600);
    assert.equal(clamp(15, 0, 10), 10);
    assert.equal(clamp(-5, 0, 10), 0);
    assert.equal(roundTo(3.14159, 2), 3.14);
    assert.equal(weightedAverage([10, 20], [1, 3]), 17.5);
    assert.equal(lerp(0, 100, 0.5), 50);
  });
});

describe("Utils: String", () => {
  it("should convert cases", async () => {
    await delay(600);
    assert.equal(toCamelCase("hello_world"), "helloWorld");
    assert.equal(toSnakeCase("helloWorld"), "hello_world");
    assert.equal(toKebabCase("helloWorld"), "hello-world");
  });

  it("should truncate and slugify", async () => {
    await delay(600);
    assert.equal(truncate("Hello World", 8), "Hello...");
    assert.equal(slugify("Hello World! How Are You?"), "hello-world-how-are-you");
  });

  it("should extract numbers and count occurrences", async () => {
    await delay(600);
    assert.deepEqual(extractNumbers("I have 3 cats and 2 dogs"), [3, 2]);
    assert.equal(countOccurrences("banana", "an"), 2);
  });
});

describe("Utils: Date", () => {
  it("should format dates", async () => {
    await delay(600);
    const d = new Date(2024, 0, 15);
    assert.equal(formatDate(d, "YYYY-MM-DD"), "2024-01-15");
    assert.equal(formatDate(d, "MM/DD/YYYY"), "01/15/2024");
  });

  it("should add days and compute diff", async () => {
    await delay(600);
    const start = new Date(2024, 0, 1);
    const end = addDays(start, 10);
    assert.equal(diffInDays(start, end), 10);
  });

  it("should check leap year and days in month", async () => {
    await delay(600);
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2023), false);
    assert.equal(daysInMonth(2024, 2), 29);
    assert.equal(daysInMonth(2023, 2), 28);
  });

  it("should parse dates", async () => {
    await delay(600);
    const d1 = parseDate("2024-01-15");
    assert.ok(d1 !== null);
    const d2 = parseDate("01/15/2024");
    assert.ok(d2 !== null);
  });
});

describe("Utils: Array", () => {
  it("should chunk arrays", async () => {
    await delay(600);
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  });

  it("should deduplicate and group", async () => {
    await delay(600);
    assert.deepEqual(unique([1, 2, 2, 3, 3, 3]), [1, 2, 3]);
    const groups = groupBy(["apple", "avocado", "banana", "blueberry"], (s) => s[0]);
    assert.equal(groups["a"].length, 2);
    assert.equal(groups["b"].length, 2);
  });

  it("should partition, zip, and sliding window", async () => {
    await delay(600);
    const [evens, odds] = partition([1, 2, 3, 4, 5], (n) => n % 2 === 0);
    assert.deepEqual(evens, [2, 4]);
    assert.deepEqual(odds, [1, 3, 5]);
    assert.deepEqual(zip([1, 2], ["a", "b"]), [[1, "a"], [2, "b"]]);
    assert.deepEqual(slidingWindow([1, 2, 3, 4], 3), [[1, 2, 3], [2, 3, 4]]);
  });
});

describe("Utils: Object", () => {
  it("should deep merge and clone", async () => {
    await delay(600);
    const merged = deepMerge({ a: 1, b: { c: 2 } }, { b: { d: 3 }, e: 4 });
    assert.equal((merged.b as Record<string, number>).c, 2);
    assert.equal((merged.b as Record<string, number>).d, 3);
    const original = { x: [1, 2], y: { z: 3 } };
    const cloned = deepClone(original);
    assert.deepEqual(cloned, original);
    cloned.x.push(3);
    assert.equal(original.x.length, 2);
  });

  it("should pick, omit, and get nested", async () => {
    await delay(600);
    const obj = { a: 1, b: 2, c: 3 };
    assert.deepEqual(pick(obj, ["a", "c"]), { a: 1, c: 3 });
    assert.deepEqual(omit(obj, ["b"]), { a: 1, c: 3 });
    assert.equal(getNestedValue({ a: { b: { c: 42 } } }, "a.b.c"), 42);
    assert.equal(getNestedValue({ a: 1 }, "x.y", "default"), "default");
  });

  it("should flatten objects", async () => {
    await delay(600);
    const flat = flattenObject({ a: { b: 1, c: { d: 2 } }, e: 3 });
    assert.equal(flat["a.b"], 1);
    assert.equal(flat["a.c.d"], 2);
    assert.equal(flat["e"], 3);
  });
});

describe("Utils: Crypto", () => {
  it("should hash and generate UUIDs", async () => {
    await delay(600);
    const h = sha256("hello");
    assert.equal(h.length, 64);
    const m = md5("hello");
    assert.equal(m.length, 32);
    const uuid = generateUuidV4();
    assert.match(uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("should compute HMAC and base64", async () => {
    await delay(600);
    const sig = hmacSha256("message", "secret");
    assert.equal(sig.length, 64);
    assert.equal(toBase64("hello"), "aGVsbG8=");
    assert.ok(safeCompare(sha256("test"), sha256("test")));
    assert.ok(!safeCompare(sha256("test"), sha256("other")));
  });

  it("should hash objects deterministically", async () => {
    await delay(600);
    const h1 = hashObject({ b: 2, a: 1 });
    const h2 = hashObject({ a: 1, b: 2 });
    assert.equal(h1, h2);
  });
});

describe("Utils: Format", () => {
  it("should format numbers, bytes, and durations", async () => {
    await delay(600);
    assert.equal(formatNumber(1234567.89), "1,234,567.89");
    assert.equal(formatBytes(1024), "1 KB");
    assert.equal(formatBytes(1048576), "1 MB");
    assert.equal(formatDuration(3661000), "1h 1m 1s");
  });

  it("should format percentages and ordinals", async () => {
    await delay(600);
    assert.equal(formatPercentage(0.756, 1), "75.6%");
    assert.equal(toOrdinal(1), "1st");
    assert.equal(toOrdinal(2), "2nd");
    assert.equal(toOrdinal(3), "3rd");
    assert.equal(toOrdinal(11), "11th");
  });
});

describe("Utils: Parse", () => {
  it("should parse JSON safely", async () => {
    await delay(600);
    const result = safeJsonParse<{ a: number }>('{"a": 1}');
    assert.equal(result.success, true);
    if (result.success) assert.equal(result.value.a, 1);
    const bad = safeJsonParse("not json");
    assert.equal(bad.success, false);
  });

  it("should parse integers and booleans", async () => {
    await delay(600);
    const intResult = parseInteger("42");
    assert.equal(intResult.success, true);
    if (intResult.success) assert.equal(intResult.value, 42);
    const boolResult = parseBoolean("yes");
    assert.equal(boolResult.success, true);
    if (boolResult.success) assert.equal(boolResult.value, true);
  });

  it("should parse CSV lines and query strings", async () => {
    await delay(600);
    assert.deepEqual(parseCsvLine('a,"b,c",d'), ["a", "b,c", "d"]);
    const qs = parseQueryString("?foo=bar&baz=qux");
    assert.equal(qs.foo, "bar");
    assert.equal(qs.baz, "qux");
  });
});

describe("Utils: Validate", () => {
  it("should validate strings with rules", async () => {
    await delay(600);
    const result = validate("hi", [required(), minLength(5)]);
    assert.equal(result.valid, false);
    assert.equal(result.errors.length, 1);
    const good = validate("hello world", [required(), minLength(5), maxLength(50)]);
    assert.equal(good.valid, true);
  });

  it("should validate numbers in range", async () => {
    await delay(600);
    const rule = numberInRange(1, 10);
    assert.equal(rule(5), null);
    assert.notEqual(rule(15), null);
  });
});

describe("Utils: Convert", () => {
  it("should convert temperatures", async () => {
    await delay(600);
    assert.equal(convertTemperature(0, "celsius", "fahrenheit"), 32);
    assert.equal(convertTemperature(100, "celsius", "fahrenheit"), 212);
    assert.ok(Math.abs(convertTemperature(0, "celsius", "kelvin") - 273.15) < 0.01);
  });

  it("should convert colors and bases", async () => {
    await delay(600);
    const rgb = hexToRgb("#ff0000");
    assert.deepEqual(rgb, { r: 255, g: 0, b: 0 });
    assert.equal(rgbToHex(255, 0, 0), "#ff0000");
    assert.equal(convertBase("ff", 16, 10), "255");
    assert.equal(convertBase("255", 10, 16), "ff");
  });

  it("should convert ms to time", async () => {
    await delay(600);
    const t = msToTime(3661001);
    assert.equal(t.hours, 1);
    assert.equal(t.minutes, 1);
    assert.equal(t.seconds, 1);
    assert.equal(t.milliseconds, 1);
  });
});

describe("Models: User", () => {
  it("should create and manage users", async () => {
    await delay(600);
    const user = new User({ email: "test@example.com", displayName: "Test User", role: "admin" }, "u1");
    assert.equal(user.role, "admin");
    assert.ok(user.hasPermission("write"));
    assert.ok(user.hasPermission("manage_users"));
    user.activate();
    assert.equal(user.status, "active");
    const profile = user.toProfile();
    assert.equal(profile.id, "u1");
  });

  it("should validate users", async () => {
    await delay(600);
    const badUser = new User({ email: "invalid", displayName: "" }, "u2");
    const errors = badUser.validate();
    assert.ok(errors.length >= 2);
  });
});

describe("Models: Product", () => {
  it("should manage product variants", async () => {
    await delay(600);
    const product = new Product({ name: "Widget", description: "A widget", category: "electronics" }, "p1");
    product.addVariant({ sku: "W-SM", name: "Small", price: { amount: 9.99, currency: "USD" }, stock: 100, attributes: { size: "small" } });
    product.addVariant({ sku: "W-LG", name: "Large", price: { amount: 14.99, currency: "USD" }, stock: 50, attributes: { size: "large" } });
    assert.equal(product.getTotalStock(), 150);
    assert.equal(product.getLowestPrice()?.amount, 9.99);
    assert.equal(product.getVariants().length, 2);
  });
});

describe("Models: Order", () => {
  it("should manage order lifecycle", async () => {
    await delay(600);
    const order = new Order("o1", "u1", [
      { productId: "p1", variantSku: "W-SM", quantity: 2, unitPrice: 9.99, currency: "USD" },
    ], { street: "123 Main", city: "NYC", state: "NY", postalCode: "10001", country: "US" });
    assert.ok(Math.abs(order.getSubtotal() - 19.98) < 0.01);
    order.confirm();
    assert.equal(order.status.kind, "confirmed");
    order.ship("TRACK123");
    assert.equal(order.status.kind, "shipped");
  });
});

describe("Models: Payment", () => {
  it("should process payments and refunds", async () => {
    await delay(600);
    const payment = new Payment("pay1", "o1", 100, "USD", { type: "credit_card", last4: "4242", brand: "Visa", expiryMonth: 12, expiryYear: 2025 });
    payment.process();
    payment.complete();
    assert.equal(payment.status, "completed");
    payment.refund("ref1", 30, "Partial refund");
    assert.equal(payment.getTotalRefunded(), 30);
    assert.equal(payment.status, "completed");
    payment.refund("ref2", 70, "Full refund");
    assert.equal(payment.status, "refunded");
  });
});

describe("Models: Invoice", () => {
  it("should calculate invoice totals", async () => {
    await delay(600);
    const invoice = new Invoice("inv1", "c1", new Date(2025, 11, 31));
    invoice.addLineItem({ description: "Service A", quantity: 2, unitPrice: 50, taxRate: 0.1 });
    invoice.addLineItem({ description: "Service B", quantity: 1, unitPrice: 100, taxRate: 0.2 });
    const tax = invoice.calculateTax();
    assert.equal(tax.subtotal, 200);
    assert.equal(tax.taxAmount, 30);
    assert.equal(tax.total, 230);
  });
});

describe("Models: Notification", () => {
  it("should manage notification lifecycle", async () => {
    await delay(600);
    const notif = new Notification("n1", { type: "email", to: "test@example.com", subject: "Hello" }, "Test body", "high");
    assert.equal(notif.deliveryStatus, "queued");
    notif.send();
    assert.equal(notif.deliveryStatus, "sending");
    notif.markDelivered();
    assert.equal(notif.deliveryStatus, "delivered");
    assert.equal(notif.getChannelDescription(), "Email to test@example.com");
  });
});

describe("Models: Audit", () => {
  it("should track audit entries", async () => {
    await delay(600);
    const log = new AuditLog();
    const entry = new AuditEntry("a1", "user", "u1", "update", "admin1");
    entry.addChange("email", "old@test.com", "new@test.com");
    log.add(entry);
    assert.equal(log.count(), 1);
    const results = log.query({ entityType: "user" });
    assert.equal(results.length, 1);
    assert.equal(results[0].changes.length, 1);
  });
});

describe("Models: Config", () => {
  it("should manage configuration", async () => {
    await delay(600);
    const config = new ConfigManager();
    config.set("database.host", "localhost");
    config.set("database.port", 5432);
    assert.equal(config.get("database.host"), "localhost");
    assert.equal(config.get("database.port"), 5432);
    assert.equal(config.size(), 2);
    assert.ok(config.has("database.host"));
  });
});

describe("Services: DataPipeline", () => {
  it("should execute pipeline stages", async () => {
    await delay(600);
    const pipeline = new DataPipeline<number[], number[]>();
    pipeline.addStage(createMapStage("double", (nums: number[]) => nums.map((n) => n * 2)));
    pipeline.addStage(createFilterStage<number>("positives", (n) => n > 5));
    const result = await pipeline.execute([1, 2, 3, 4, 5]);
    assert.ok(result.success);
    assert.deepEqual(result.data, [6, 8, 10]);
    assert.equal(result.stagesExecuted, 2);
  });
});

describe("Services: BatchProcessor", () => {
  it("should process items in batches", async () => {
    await delay(600);
    const processor = new BatchProcessor<number, number>(
      async (n) => {
        await delay(5);
        return n * 2;
      },
      { batchSize: 3, concurrency: 2 }
    );
    const result = await processor.process([1, 2, 3, 4, 5]);
    assert.equal(result.totalProcessed, 5);
    assert.equal(result.totalFailed, 0);
    assert.deepEqual([...result.successful].sort((a, b) => a - b), [2, 4, 6, 8, 10]);
  });
});

describe("Services: CacheManager", () => {
  it("should cache and retrieve values", async () => {
    await delay(600);
    const cache = new CacheManager<string>({ maxSize: 3, defaultTtl: 60000, evictionPolicy: "lru" });
    cache.set("a", "one");
    cache.set("b", "two");
    assert.equal(cache.get("a"), "one");
    assert.equal(cache.get("c"), undefined);
    const stats = cache.getStats();
    assert.equal(stats.hits, 1);
    assert.equal(stats.misses, 1);
  });

  it("should evict when at capacity", async () => {
    await delay(600);
    const cache = new CacheManager<number>({ maxSize: 2, defaultTtl: 60000, evictionPolicy: "fifo" });
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);
    assert.equal(cache.get("a"), undefined);
    assert.equal(cache.get("c"), 3);
  });
});

describe("Services: EventEmitter", () => {
  it("should emit and handle events", async () => {
    await delay(600);
    const emitter = new TypedEventEmitter<{ data: string; count: number }>();
    let received = "";
    emitter.on("data", (val) => { received = val; });
    await emitter.emit("data", "hello");
    assert.equal(received, "hello");
    assert.equal(emitter.listenerCount("data"), 1);
  });
});

describe("Services: RateLimiter", () => {
  it("should enforce rate limits", async () => {
    await delay(600);
    const limiter = new RateLimiter({ maxRequests: 2, windowMs: 1000, algorithm: "fixed_window" });
    const r1 = limiter.consume("key1");
    assert.equal(r1.allowed, true);
    const r2 = limiter.consume("key1");
    assert.equal(r2.allowed, true);
    const r3 = limiter.consume("key1");
    assert.equal(r3.allowed, false);
  });
});

describe("Services: RetryHandler", () => {
  it("should retry failed operations", async () => {
    await delay(600);
    let attempts = 0;
    const handler = new RetryHandler({ maxAttempts: 3, initialDelay: 10, maxDelay: 100, backoff: "constant" });
    const result = await handler.execute(async () => {
      attempts++;
      if (attempts < 3) throw new Error("Not yet");
      return "success";
    });
    assert.equal(result.success, true);
    assert.equal(result.value, "success");
    assert.equal(result.attempts, 3);
  });
});

describe("Validators: Email", () => {
  it("should validate emails", async () => {
    await delay(600);
    assert.ok(isValidEmail("test@example.com"));
    assert.ok(!isValidEmail("not-an-email"));
    const result = validateEmail("user+tag@example.com");
    assert.equal(result.valid, true);
    assert.equal(result.domain, "example.com");
    assert.equal(normalizeEmail("Test@Example.COM"), "test@example.com");
  });
});

describe("Validators: Phone", () => {
  it("should validate phone numbers", async () => {
    await delay(600);
    assert.ok(isValidPhone("+14155551234"));
    const result = validatePhone("+14155551234");
    assert.equal(result.valid, true);
    assert.equal(result.countryCode, "US");
  });
});

describe("Validators: URL", () => {
  it("should validate URLs", async () => {
    await delay(600);
    assert.ok(isValidUrl("https://example.com/path"));
    assert.ok(!isValidUrl("not a url"));
    const result = validateUrl("https://example.com/path?q=1", { requireHttps: true });
    assert.equal(result.valid, true);
    assert.equal(result.parsed?.hostname, "example.com");
  });

  it("should join URLs", async () => {
    await delay(600);
    assert.equal(joinUrl("https://api.example.com", "v1", "users"), "https://api.example.com/v1/users");
  });
});

describe("Validators: DateRange", () => {
  it("should validate date ranges", async () => {
    await delay(600);
    const start = new Date(2024, 0, 1);
    const end = new Date(2024, 6, 1);
    const result = validateDateRange(start, end);
    assert.equal(result.valid, true);
    assert.ok(result.durationDays > 180);
  });

  it("should detect overlaps and merge ranges", async () => {
    await delay(600);
    const a = { start: new Date(2024, 0, 1), end: new Date(2024, 3, 1) };
    const b = { start: new Date(2024, 2, 1), end: new Date(2024, 6, 1) };
    assert.ok(rangesOverlap(a, b));
    const merged = mergeRanges([a, b]);
    assert.equal(merged.length, 1);
  });
});

describe("Validators: Numeric", () => {
  it("should validate numbers", async () => {
    await delay(600);
    assert.ok(isPositiveInteger(42));
    assert.ok(!isPositiveInteger(-1));
    assert.ok(!isPositiveInteger(3.14));
    const result = validateNumeric(42, { min: 0, max: 100, integer: true });
    assert.equal(result.valid, true);
  });

  it("should check tolerance", async () => {
    await delay(600);
    assert.ok(isWithinTolerance(105, 100, 10));
    assert.ok(!isWithinTolerance(120, 100, 10));
  });
});

describe("Transformers: CSV", () => {
  it("should parse and generate CSV", async () => {
    await delay(600);
    const csv = "name,age\nAlice,30\nBob,25";
    const rows = parseCsv(csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].name, "Alice");
    const output = toCsv([{ name: "Charlie", age: 35 }]);
    assert.ok(output.includes("Charlie"));
  });
});

describe("Transformers: JSON", () => {
  it("should get, set, and transform JSON", async () => {
    await delay(600);
    const obj = { a: { b: { c: 42 } } };
    assert.equal(jsonGet(obj, "a.b.c"), 42);
    const updated = jsonSet({ x: 1 } as Record<string, unknown>, "y.z", 2);
    assert.equal(jsonGet(updated, "y.z"), 2);
  });

  it("should flatten and unflatten JSON", async () => {
    await delay(600);
    const flat = jsonFlatten({ a: { b: 1 }, c: 2 });
    assert.equal(flat["a.b"], 1);
    assert.equal(flat["c"], 2);
    const unflat = jsonUnflatten(flat);
    assert.equal(jsonGet(unflat, "a.b"), 1);
  });

  it("should apply transform operations", async () => {
    await delay(600);
    const result = jsonTransform({ name: "Alice", age: 30 }, [
      { type: "set", path: "email", value: "alice@test.com" },
      { type: "map", path: "age", fn: (v: unknown): number => (v as number) + 1 },
    ]);
    assert.equal(result.email, "alice@test.com");
    assert.equal(result.age, 31);
  });
});

describe("Transformers: XML", () => {
  it("should create and serialize XML", async () => {
    await delay(600);
    const doc = createElement("root", {}, [
      createElement("item", { id: "1" }, [createText("Hello")]),
      createElement("item", { id: "2" }, [createText("World")]),
    ]);
    const xml = serializeXml(doc);
    assert.ok(xml.includes("<root>"));
    assert.ok(xml.includes('<item id="1">Hello</item>'));
  });

  it("should convert objects to XML", async () => {
    await delay(600);
    const xml = objectToXml({ name: "Alice", age: 30 }, "person");
    const serialized = serializeXml(xml);
    assert.ok(serialized.includes("<person>"));
    assert.ok(serialized.includes("<name>Alice</name>"));
  });
});

describe("Transformers: Normalize", () => {
  it("should normalize with min-max", async () => {
    await delay(600);
    const { normalized, min, max } = minMaxNormalize([10, 20, 30, 40, 50]);
    assert.equal(min, 10);
    assert.equal(max, 50);
    assert.equal(normalized[0], 0);
    assert.equal(normalized[4], 1);
  });

  it("should normalize with z-score", async () => {
    await delay(600);
    const { normalized, mean: m, stdDev } = zScoreNormalize([10, 20, 30, 40, 50]);
    assert.equal(m, 30);
    assert.ok(stdDev > 0);
    assert.ok(Math.abs(normalized[2]) < 0.01);
  });
});

describe("Transformers: Aggregate", () => {
  it("should compute aggregates", async () => {
    await delay(600);
    assert.equal(computeAggregate([1, 2, 3, 4, 5], "sum"), 15);
    assert.equal(computeAggregate([1, 2, 3, 4, 5], "avg"), 3);
    assert.equal(computeAggregate([1, 2, 3, 4, 5], "min"), 1);
    assert.equal(computeAggregate([1, 2, 3, 4, 5], "max"), 5);
  });

  it("should aggregate by group", async () => {
    await delay(600);
    const data = [
      { category: "A", value: 10 },
      { category: "A", value: 20 },
      { category: "B", value: 30 },
    ];
    const results = aggregateBy(data, "category", [{ column: "value", function: "sum" }]);
    assert.equal(results.length, 2);
    const groupA = results.find((r) => r.groupValue === "A");
    assert.equal(groupA?.aggregations["sum_value"], 30);
  });

  it("should compute running and moving aggregates", async () => {
    await delay(600);
    const running = runningAggregate([1, 2, 3, 4, 5], "sum");
    assert.deepEqual(running, [1, 3, 6, 10, 15]);
    const moving = movingAggregate([1, 2, 3, 4, 5], 3, "avg");
    assert.ok(Math.abs(moving[2] - 2) < 0.01);
    assert.ok(Math.abs(moving[4] - 4) < 0.01);
  });
});

describe("Transformers: Filter", () => {
  it("should filter data with expressions", async () => {
    await delay(600);
    const data = [
      { name: "Alice", age: 30 },
      { name: "Bob", age: 25 },
      { name: "Charlie", age: 35 },
    ];
    const result = filterData(data, gt("age", 28));
    assert.equal(result.length, 2);
  });

  it("should combine filters with AND/OR/NOT", async () => {
    await delay(600);
    const data = [
      { name: "Alice", age: 30, active: true },
      { name: "Bob", age: 25, active: false },
      { name: "Charlie", age: 35, active: true },
    ];
    const result = filterData(data, and(gt("age", 20), eq("active", true)));
    assert.equal(result.length, 2);
    const orResult = filterData(data, or(eq("name", "Alice"), eq("name", "Bob")));
    assert.equal(orResult.length, 2);
    const notResult = filterData(data, not(eq("active", false)));
    assert.equal(notResult.length, 2);
  });
});

describe("Validators: Schema", () => {
  it("should validate objects against schema", async () => {
    await delay(600);
    const errors = validateSchema({ name: "Alice", age: 30 }, {
      type: "object",
      properties: {
        name: { type: "string", required: true, minLength: 1 },
        age: { type: "number", required: true, min: 0, max: 150 },
      },
    });
    assert.equal(errors.length, 0);
  });

  it("should report schema errors", async () => {
    await delay(600);
    const errors = validateSchema({ name: 123 }, {
      type: "object",
      properties: {
        name: { type: "string", required: true },
      },
    });
    assert.ok(errors.length > 0);
  });
});
