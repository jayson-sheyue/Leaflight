package local.leaflight.reader;

/** Immutable credentials for one generation session. Prefixes do not select a service. */
final class GeminiGateway {
    final String apiKey;
    final String provider;
    final String model;
    GeminiGateway(String value, String source) { this(value, source, null); }
    GeminiGateway(String value, String source, String modelId) {
        apiKey = value == null ? "" : value.trim();
        if (apiKey.length() < 1 || apiKey.length() > 4096 || !apiKey.matches("[A-Za-z0-9._-]+")) throw new IllegalArgumentException("invalid-key");
        provider = provider(source);
        model = modelId == null ? null : model(modelId);
    }
    static String provider(String value) {
        String source = value == null ? "gemini" : value;
        if (!source.equals("gemini") && !source.equals("vertex-express") && !source.equals("deepseek") && !source.equals("openai")) throw new IllegalArgumentException("invalid-provider");
        return source;
    }
    static String model(String value) {
        String id = value == null ? "" : value.trim();
        if (id.startsWith("models/")) id = id.substring(7);
        if (!id.matches("[a-zA-Z0-9._-]{1,100}")) throw new IllegalArgumentException("invalid-model");
        return id;
    }
    static String defaultModel(String source) { return source.equals("deepseek") ? "deepseek-flash" : source.equals("openai") ? "gpt-4.1-mini" : "gemini-2.5-flash"; }
    boolean google() { return provider.equals("gemini") || provider.equals("vertex-express"); }
    String endpoint(String value) {
        if (provider.equals("deepseek")) return "https://api.deepseek.com/chat/completions";
        if (provider.equals("openai")) return "https://api.openai.com/v1/chat/completions";
        String base = provider.equals("vertex-express")
            ? "https://aiplatform.googleapis.com/v1beta1/publishers/google/models/"
            : "https://generativelanguage.googleapis.com/v1beta/models/";
        return base + model(model == null ? value : model) + ":generateContent";
    }
}
