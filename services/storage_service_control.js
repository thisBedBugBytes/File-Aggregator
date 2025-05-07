class ServiceFactory{

    constructor(){
        this.providers = {};
    }

    register(providerName, providerClass){
        this.providers[providerName] = providerClass;
    }

    create(provider, creds){
        const Provider = this.providers[provider];
        if(!Provider){
            throw new Error(`Provider ${provider} is not supported!`);
        }
        if(creds){
        return new Provider(creds);
        }
        else{
            return new Provider();
        }
    }
}

module.exports = new ServiceFactory();