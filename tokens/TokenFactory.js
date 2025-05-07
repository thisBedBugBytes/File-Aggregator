class TokenFactory {
    constructor() {
      this.providers = new Map();
    }
  
    register(providerName, ProviderClass) {
      if (typeof ProviderClass !== 'function') {
        throw new Error('Provider must be a class/constructor');
      }
      this.providers.set(providerName, ProviderClass);
    }
  
    create(providerName, tokens) {
      const ProviderClass = this.providers.get(providerName);
      if (!ProviderClass) {
        throw new Error(`Provider ${providerName} is not registered`);
      }
      
      try {
        return tokens ? new ProviderClass(tokens) : new ProviderClass();
      } catch (error) {
        throw new Error(`Failed to create ${providerName} provider: ${error.message}`);
      }
    }
  }
  
  module.exports = new TokenFactory();