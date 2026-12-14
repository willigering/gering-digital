const icons = {
    Google:'google', Gemini:'google', 'Gemini Omni':'google', 'Veo3.1 API':'google',
    Bytedance:'bytedance', Seedream:'bytedance', Volcengine:'bytedance', OmniHuman:'bytedance',
    'GPT Image':'openai', '4o Image API':'openai', Kling:'kling', ElevenLabs:'elevenlabs',
    Suno:'suno', HappyWan:'alibabacloud', Wan:'alibabacloud', 'Grok Imagine':'x', NVIDIA:'nvidia',
};

export function providerIcon(family) {
    return Object.hasOwn(icons,family) ? 'model-previews/'+icons[family]+'.svg' : null;
}

export const modelExamples = {
    'nano-banana-2':{poster:'banana2', source:'https://kie.ai/nano-banana-2', credit:'KIE AI'},
    'nano-banana-3':{poster:'banana3', source:'https://kie.ai/nano-banana-3', credit:'KIE AI'},
    'bytedance/seedance-2':{
        poster:'seedance', source:'https://seed.bytedance.com/en/blog/official-launch-of-seedance-2-0', credit:'ByteDance',
        video:'model-previews/seedance.mp4',
    },
    'kling-3.0/video':{
        poster:'kling', source:'https://kie.ai/kling-3-0', credit:'KIE AI',
        video:'model-previews/kling.mp4',
    },
    'veo-3-1':{poster:'veo', source:'https://kie.ai/veo3-1', cover:true},
};
