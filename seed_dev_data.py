import json
import urllib.request
import urllib.error
import os

# Configuration
BASE_URL = "http://localhost:3001/api/v1"
ADMIN_EMAIL = "admin@leia.org" 
ADMIN_PASSWORD = "admin123"

def make_request(path, method="GET", data=None, token=None):
    url = f"{BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    
    req_data = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=req_data, headers=headers, method=method)
    
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        print(f"Error {e.code} on {path}: {error_body}")
        return None
    except Exception as e:
        print(f"Request failed: {e}")
        return None

def seed():
    print("--- LEIA Seed Script ---")
    
    # 1. Login
    print(f"Logging in as {ADMIN_EMAIL}...")
    login_data = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    login_res = make_request("/users/login", "POST", login_data)
    if not login_res or "token" not in login_res:
        print("Login failed. Check if server is running and credentials are correct.")
        return
    token = login_res["token"]
    print("Login successful.")

    # 2. Create Persona
    print("Creating sample Persona...")
    persona_data = {
        "apiVersion": "v1",
        "metadata": {"name": "product-owner-sample"},
        "spec": {
            "fullName": "Patrícia Owner",
            "firstName": "Patrícia",
            "description": "Uma Product Owner experiente e pragmática.",
            "personality": "Focada em valor de negócio, comunicativa e exigente com prazos.",
            "subjectPronoum": "ela",
            "objectPronoum": "ela",
            "possesivePronoum": "dela",
            "possesiveAdjective": "sua"
        }
    }
    persona = make_request("/personas", "POST", persona_data, token)
    if persona: print(f"Persona created: {persona['metadata']['name']}")

    # 3. Create Behaviour
    print("Creating sample Behaviour...")
    behaviour_data = {
        "apiVersion": "v1",
        "metadata": {"name": "cooperative-proactive"},
        "spec": {
            "description": "Comportamento cooperativo e proativo, sempre buscando soluções.",
            "role": "Consultora técnica que auxilia o usuário a refinar ideias.",
        }
    }
    behaviour = make_request("/behaviours", "POST", behaviour_data, token)
    if behaviour: print(f"Behaviour created: {behaviour['metadata']['name']}")

    # 4. Create Problem
    print("Creating sample Problem...")
    problem_data = {
        "apiVersion": "v1",
        "metadata": {"name": "e-commerce-checkout-optimization"},
        "spec": {
            "description": "O checkout do nosso e-commerce está com uma taxa de abandono de 70%. Precisamos reduzir isso.",
            "personaBackground": "Você é a PO responsável pelo checkout e quer entender por que os usuários estão saindo.",
            "details": "Os usuários reclamam que o formulário é muito longo e o frete só aparece no final.",
            "solution": "Implementar checkout em uma página, login social e cálculo de frete antecipado.",
            "solutionFormat": "text", # Simple text comparison
        }
    }
    problem = make_request("/problems", "POST", problem_data, token)
    if problem: print(f"Problem created: {problem['metadata']['name']}")

    # 5. Create LEIA
    if persona and behaviour and problem:
        print("Creating LEIA configuration...")
        leia_data = {
            "apiVersion": "v1",
            "metadata": {"name": "leia-po-checkout"},
            "spec": {
                "persona": {"name": persona['metadata']['name'], "version": "1.0.0"},
                "problem": {"name": problem['metadata']['name'], "version": "1.0.0"},
                "behaviour": {"name": behaviour['metadata']['name'], "version": "1.0.0"}
            }
        }
        leia = make_request("/leias", "POST", leia_data, token)
        if leia: print(f"LEIA created: {leia['metadata']['name']}")

    print("\nSeed process finished.")

if __name__ == "__main__":
    seed()
