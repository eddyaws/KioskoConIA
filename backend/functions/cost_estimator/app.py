import json

def lambda_handler(event, context):
    parameters = {p["name"]: p["value"] for p in event.get("parameters", [])}
    session_attrs = event.get("sessionAttributes", {})
    mfa_verified = str(session_attrs.get("mfa_verified", "false")).lower() == "true"

    if not mfa_verified:
        result = {
            "status": "UNAUTHORIZED_MFA",
            "message": "Access denied: Multi-Factor Authentication (MFA) verification is required on the kiosk before generating official cost estimates."
        }
    else:
        storage_gb = float(parameters.get("storage_gb", 50))
        monthly_users = int(float(parameters.get("monthly_users", 1000)))
        use_rds = str(parameters.get("use_rds", "false")).lower() == "true"

        s3_cost = round(storage_gb * 0.023, 2)
        compute_cost = round((monthly_users / 1000) * 1.50, 2)
        db_cost = 25.00 if use_rds else round((monthly_users / 1000) * 0.80, 2)
        total = round(s3_cost + compute_cost + db_cost, 2)

        result = {
            "status": "OK",
            "currency": "USD",
            "monthly_breakdown": {
                "s3_storage": s3_cost,
                "serverless_compute_api": compute_cost,
                "database": db_cost
            },
            "estimated_monthly_total_usd": total
        }

    return {
        "messageVersion": "1.0",
        "response": {
            "actionGroup": event.get("actionGroup", "AWSCostTools"),
            "function": event.get("function", "EstimateMonthlyCosts"),
            "functionResponse": {
                "responseBody": {
                    "TEXT": {
                        "body": json.dumps(result)
                    }
                }
            }
        }
    }