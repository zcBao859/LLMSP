import requests
import json

url = 'https://chat.intern-ai.org.cn/api/v1/chat/completions'
header = {
    'Content-Type':'application/json',
    "Authorization":"sk-Mfm4iJYoZ51meIp34L5AQUax1Dkg6lMlfzzEwgcjJ7xYqKpr"
}
data = {
    "model": "intern-s1",  
    "messages": [{
        "role": "user",
        "content": "你好~"
    }]
}

res = requests.post(url, headers=header, data=json.dumps(data))
print(res.status_code)
print(res.json())
print(res.json()["choices"][0]['message']["content"])