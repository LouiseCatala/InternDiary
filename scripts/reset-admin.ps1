$ErrorActionPreference = 'Stop'
$config = @{}
Get-Content -LiteralPath '.env.local' | ForEach-Object {
    if ($_ -match '^\s*([A-Z_]+)=(.*)$') {
        $config[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
    }
}
$url = $config['VITE_SUPABASE_URL']
$key = $config['SUPABASE_SERVICE_ROLE_KEY']
if (!$url -or !$key) { throw 'Missing Supabase configuration in .env.local' }
$password = Read-Host 'New admin password (12-72 characters)' -AsSecureString
$confirm = Read-Host 'Confirm new password' -AsSecureString
$plain = [System.Net.NetworkCredential]::new('', $password).Password
$again = [System.Net.NetworkCredential]::new('', $confirm).Password
if ($plain -ne $again -or $plain.Length -lt 12 -or $plain.Length -gt 72) {
    throw 'Passwords must match and contain 12-72 characters.'
}
$headers = @{ apikey = $key }
if ($key.StartsWith('eyJ')) { $headers.Authorization = "Bearer $key" }
$agent = 'InternLog-AdminCLI/1.0' 
$base = $url.TrimEnd('/') + '/auth/v1/admin/users'
$email = 'sysadmin@interndia.local'
$admin = $null
for ($page = 1; ; $page++) {
    $result = Invoke-RestMethod -UserAgent $agent -Uri "${base}?page=$page&per_page=1000" -Headers $headers
    $admin = $result.users | Where-Object { $_.email -eq $email } | Select-Object -First 1
    if ($admin -or $result.users.Count -lt 1000) { break }
}
$body = @{ password = $plain; email_confirm = $true }
if ($admin) {
    $null = Invoke-RestMethod -UserAgent $agent -Method Put -Uri "$base/$($admin.id)" -Headers $headers `
        -ContentType 'application/json' -Body ($body | ConvertTo-Json)
} else {
    $body.email = $email
    $null = Invoke-RestMethod -UserAgent $agent -Method Post -Uri $base -Headers $headers `
        -ContentType 'application/json' -Body ($body | ConvertTo-Json)
}
$plain = $null
$again = $null
Write-Host "Admin account is ready: $email"
