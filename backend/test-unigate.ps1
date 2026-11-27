[CmdletBinding()]
param(
    [string]$BaseUrl = "http://localhost:3000/api",
    [long]$VehicleId = 5
)

$ErrorActionPreference = "Stop"
$Results = [System.Collections.Generic.List[object]]::new()
$Headers = $null
$AdminId = $null
$EntryOpened = $false
$ExitOpened = $false
$CanRunSimulation = $false

function Add-Result {
    param([string]$Name, [bool]$Passed, [string]$Details = "")
    $Results.Add([pscustomobject]@{
        Test = $Name
        Result = if ($Passed) { "PASS" } else { "FAIL" }
        Details = $Details
    })
    if ($Passed) {
        Write-Host "[PASS] $Name" -ForegroundColor Green
    } else {
        Write-Host "[FAIL] $Name - $Details" -ForegroundColor Red
    }
}

function Invoke-Api {
    param(
        [ValidateSet("GET","POST","PATCH","DELETE")]
        [string]$Method,
        [string]$Path,
        [object]$Body = $null
    )

    $params = @{
        Method = $Method
        Uri = "$BaseUrl$Path"
        Headers = $Headers
        ContentType = "application/json"
        TimeoutSec = 30
    }

    if ($null -ne $Body) {
        $params.Body = $Body | ConvertTo-Json -Depth 12 -Compress
    }

    try {
        return Invoke-RestMethod @params
    } catch {
        $message = $_.Exception.Message
        try {
            if ($_.ErrorDetails.Message) {
                $message += " | " + $_.ErrorDetails.Message
            }
        } catch {}
        throw "$Method $Path : $message"
    }
}

function Get-Data {
    param([object]$Response)
    if ($null -ne $Response -and $Response.PSObject.Properties.Name -contains "data") {
        return $Response.data
    }
    return $Response
}

function Get-Items {
    param([object]$Response)

    $data = Get-Data $Response
    if ($null -eq $data) { return @() }
    if ($data -is [System.Array]) { return @($data) }

    foreach ($key in @("items","results","rows","records","vehicles","users","sessions","entries","logs","events","visits","permissions","credentials","barriers")) {
        if ($data.PSObject.Properties.Name -contains $key) {
            $value = $data.$key
            if ($null -eq $value) { return @() }
            return @($value)
        }
    }

    return @()
}

function Get-ObjectValue {
    param([object]$Object, [string[]]$Names)
    if ($null -eq $Object) { return $null }
    foreach ($name in $Names) {
        if ($Object.PSObject.Properties.Name -contains $name) {
            return $Object.$name
        }
    }
    return $null
}

function Test-ReadEndpoint {
    param([string]$Name, [string]$Path)
    try {
        $null = Invoke-Api -Method GET -Path $Path
        Add-Result $Name $true $Path
    } catch {
        Add-Result $Name $false $_.Exception.Message
    }
}

Write-Host "`n========== UNIGATE - TESTS API ==========" -ForegroundColor Cyan
Write-Host "API : $BaseUrl"
Write-Host "Véhicule de simulation : $VehicleId`n"

# 1. Santé de l'API
try {
    $health = Invoke-RestMethod -Method GET -Uri "$BaseUrl/health" -TimeoutSec 15
    $healthData = Get-Data $health
    Add-Result "API et base de données disponibles" ($health.success -eq $true) "GET /health"
} catch {
    Add-Result "API et base de données disponibles" $false $_.Exception.Message
    Write-Host "`nArrêt : démarrer le backend avant de relancer ce script." -ForegroundColor Yellow
    return
}

# 2. Authentification administrateur
try {
    $SecurePassword = Read-Host "Mot de passe de unigate.admin" -AsSecureString
    $Credential = [PSCredential]::new("unigate.admin", $SecurePassword)
    $Password = $Credential.GetNetworkCredential().Password

    $loginBody = @{
        login_name = "unigate.admin"
        password = $Password
    }

    $login = Invoke-RestMethod -Method POST `
        -Uri "$BaseUrl/auth/login" `
        -ContentType "application/json" `
        -Body ($loginBody | ConvertTo-Json -Compress) `
        -TimeoutSec 30

    if (-not $login.data.token) {
        throw "La réponse de connexion ne contient pas de token."
    }

    $Headers = @{ Authorization = "Bearer $($login.data.token)" }
    $AdminId = [long]$login.data.user.user_id

    $Password = $null
    $Credential = $null
    $SecurePassword = $null
    $loginBody = $null
    $login = $null

    Add-Result "Authentification administrateur" $true "Compte unigate.admin"
} catch {
    $Password = $null
    $Credential = $null
    $SecurePassword = $null
    Add-Result "Authentification administrateur" $false $_.Exception.Message
    return
}

# 3. Vérification du compte connecté
try {
    $me = Invoke-Api -Method GET -Path "/auth/me"
    Add-Result "GET /auth/me" $true "Utilisateur connecté : $AdminId"
} catch {
    Add-Result "GET /auth/me" $false $_.Exception.Message
}

# 4. Vérification des endpoints en lecture seule
$readEndpoints = @(
    @{ Name = "Liste des barrières"; Path = "/barriers" },
    @{ Name = "Liste des véhicules"; Path = "/vehicles?limit=5" },
    @{ Name = "Liste des utilisateurs"; Path = "/users?limit=5" },
    @{ Name = "Liste des identifiants"; Path = "/credentials?limit=5" },
    @{ Name = "Liste des autorisations"; Path = "/permissions?limit=5" },
    @{ Name = "File prioritaire entrée"; Path = "/priority-queue?direction=entry&limit=5" },
    @{ Name = "File prioritaire sortie"; Path = "/priority-queue?direction=exit&limit=5" },
    @{ Name = "Journaux d'accès"; Path = "/access-logs?limit=5" },
    @{ Name = "Sessions du campus"; Path = "/campus-sessions?limit=5" },
    @{ Name = "Événements de simulation"; Path = "/simulation-events?limit=5" },
    @{ Name = "Véhicules associés aux utilisateurs"; Path = "/user-vehicles?limit=5" },
    @{ Name = "Visites"; Path = "/visits?limit=5" },
    @{ Name = "Tableau de bord statistique"; Path = "/statistics/dashboard" }
)

foreach ($endpoint in $readEndpoints) {
    Test-ReadEndpoint -Name $endpoint.Name -Path $endpoint.Path
}

$today = (Get-Date).ToString("yyyy-MM-dd")
$monthAgo = (Get-Date).AddDays(-30).ToString("yyyy-MM-dd")
foreach ($report in @(
    @{ Name = "Rapport journalier"; Path = "/statistics/reports/daily?date_from=$monthAgo&date_to=$today" },
    @{ Name = "Rapport des décisions"; Path = "/statistics/reports/decisions?date_from=$monthAgo&date_to=$today" },
    @{ Name = "Rapport des heures de pointe"; Path = "/statistics/reports/peak-hours?date_from=$monthAgo&date_to=$today" },
    @{ Name = "Rapport des motifs de refus"; Path = "/statistics/reports/denial-reasons?date_from=$monthAgo&date_to=$today" }
)) {
    Test-ReadEndpoint -Name $report.Name -Path $report.Path
}

# 5. Préconditions : aucune mutation si le système n'est pas dans un état sûr.
try {
    $barrierResponse = Invoke-Api -Method GET -Path "/barriers"
    $barriers = @(Get-Items $barrierResponse)

    $entryBarrier = $barriers | Where-Object { $_.direction -eq "entry" } | Select-Object -First 1
    $exitBarrier = $barriers | Where-Object { $_.direction -eq "exit" } | Select-Object -First 1

    if ($null -eq $entryBarrier -or $null -eq $exitBarrier) {
        throw "Les deux barrières (entry et exit) doivent être présentes."
    }
    if ($entryBarrier.is_enabled -ne $true -or $exitBarrier.is_enabled -ne $true) {
        throw "Une des barrières est désactivée."
    }
    if ($entryBarrier.state -ne "closed" -or $exitBarrier.state -ne "closed") {
        throw "Les deux barrières doivent être fermées avant le test."
    }

    $vehicleResponse = Invoke-Api -Method GET -Path "/vehicles/$VehicleId"
    $vehicleData = Get-Data $vehicleResponse
    $vehicle = Get-ObjectValue $vehicleData @("vehicle","item")
    if ($null -eq $vehicle) { $vehicle = $vehicleData }

    if ($null -eq $vehicle -or [string]$vehicle.vehicle_id -ne [string]$VehicleId) {
        throw "Véhicule $VehicleId introuvable."
    }
    if ($vehicle.is_active -ne $true) {
        throw "Le véhicule $VehicleId n'est pas actif."
    }

    $activeSessionsResponse = Invoke-Api -Method GET -Path "/campus-sessions?vehicle_id=$VehicleId&status=active&limit=10"
    $activeSessions = @(Get-Items $activeSessionsResponse)
    if ($activeSessions.Count -gt 0) {
        throw "Le véhicule $VehicleId possède déjà une session active."
    }

    foreach ($direction in @("entry","exit")) {
        $queueResponse = Invoke-Api -Method GET -Path "/priority-queue?direction=$direction&limit=100"
        $queueItems = @(Get-Items $queueResponse)
        $conflict = $queueItems | Where-Object {
            [string]$_.vehicle_id -eq [string]$VehicleId -and $_.status -in @("waiting","called")
        } | Select-Object -First 1

        if ($null -ne $conflict) {
            throw "Le véhicule $VehicleId possède déjà une demande active dans la file $direction."
        }
    }

    $evaluation = Invoke-Api -Method POST -Path "/simulation/evaluate" -Body @{
        direction = "entry"
        vehicle_id = $VehicleId
    }
    $evaluationData = Get-Data $evaluation
    if ($evaluation.success -ne $true -or $evaluationData.allowed -ne $true) {
        throw "L'évaluation d'entrée n'autorise pas le véhicule. Réponse : $($evaluation | ConvertTo-Json -Depth 8 -Compress)"
    }

    Add-Result "Préconditions de simulation" $true "Véhicule actif, sans session/file active, barrières fermées, entrée autorisée."
    $CanRunSimulation = $true
} catch {
    Add-Result "Préconditions de simulation" $false $_.Exception.Message
    Write-Host "Simulation réelle ignorée pour protéger les données et l'état des barrières." -ForegroundColor Yellow
}

# 6. Cycle réel entrée -> sortie, uniquement si toutes les préconditions sont réunies.
if ($CanRunSimulation) {
    try {
        $openEntry = Invoke-Api -Method POST -Path "/simulation/open-barrier" -Body @{
            direction = "entry"
            vehicle_id = $VehicleId
        }

        if ($openEntry.success -ne $true -or -not $openEntry.data.access_log_id) {
            throw "Ouverture entrée non confirmée : $($openEntry | ConvertTo-Json -Depth 8 -Compress)"
        }
        $EntryOpened = $true
        Add-Result "Ouverture automatique entrée" $true "Journal #$($openEntry.data.access_log_id)"

        $confirmEntry = Invoke-Api -Method POST -Path "/simulation/confirm-passage" -Body @{
            direction = "entry"
            vehicle_id = $VehicleId
            access_log_id = $openEntry.data.access_log_id
            sensor_confirmed = $true
            obstacle_present = $false
        }

        if ($confirmEntry.success -ne $true) {
            throw "Confirmation du passage entrée échouée."
        }
        $EntryOpened = $false
        Add-Result "Confirmation du passage entrée" $true "Session créée."

        $exitEvaluation = Invoke-Api -Method POST -Path "/simulation/evaluate" -Body @{
            direction = "exit"
            vehicle_id = $VehicleId
        }
        if ($exitEvaluation.success -ne $true -or $exitEvaluation.data.allowed -ne $true) {
            throw "L'évaluation de sortie n'autorise pas le véhicule."
        }
        Add-Result "Évaluation de sortie" $true "Session active reconnue."

        $openExit = Invoke-Api -Method POST -Path "/simulation/open-barrier" -Body @{
            direction = "exit"
            vehicle_id = $VehicleId
        }

        if ($openExit.success -ne $true -or -not $openExit.data.access_log_id) {
            throw "Ouverture sortie non confirmée."
        }
        $ExitOpened = $true
        Add-Result "Ouverture automatique sortie" $true "Journal #$($openExit.data.access_log_id)"

        $confirmExit = Invoke-Api -Method POST -Path "/simulation/confirm-passage" -Body @{
            direction = "exit"
            vehicle_id = $VehicleId
            access_log_id = $openExit.data.access_log_id
            sensor_confirmed = $true
            obstacle_present = $false
        }

        if ($confirmExit.success -ne $true) {
            throw "Confirmation du passage sortie échouée."
        }
        $ExitOpened = $false
        Add-Result "Confirmation du passage sortie" $true "Session clôturée."
    } catch {
        Add-Result "Cycle entrée-sortie" $false $_.Exception.Message
    } finally {
        # Fermeture de sécurité uniquement si ce script a ouvert la barrière
        # et n'a pas obtenu la confirmation du passage.
        if ($EntryOpened) {
            try {
                $null = Invoke-Api -Method POST -Path "/simulation/manual-close" -Body @{
                    direction = "entry"
                    obstacle_present = $false
                    reason = "Fermeture de sécurité après test automatisé"
                }
                Add-Result "Fermeture de sécurité entrée" $true "Barrière refermée."
            } catch {
                Add-Result "Fermeture de sécurité entrée" $false $_.Exception.Message
            }
        }
        if ($ExitOpened) {
            try {
                $null = Invoke-Api -Method POST -Path "/simulation/manual-close" -Body @{
                    direction = "exit"
                    obstacle_present = $false
                    reason = "Fermeture de sécurité après test automatisé"
                }
                Add-Result "Fermeture de sécurité sortie" $true "Barrière refermée."
            } catch {
                Add-Result "Fermeture de sécurité sortie" $false $_.Exception.Message
            }
        }
    }
}

# 7. Vérifications finales en lecture seule
foreach ($endpoint in @(
    @{ Name = "État final des barrières"; Path = "/barriers" },
    @{ Name = "Derniers journaux d'accès"; Path = "/access-logs?limit=5" },
    @{ Name = "Dernières sessions"; Path = "/campus-sessions?limit=5" },
    @{ Name = "Derniers événements"; Path = "/simulation-events?limit=5" },
    @{ Name = "État final de la file entrée"; Path = "/priority-queue?direction=entry&limit=5" },
    @{ Name = "État final de la file sortie"; Path = "/priority-queue?direction=exit&limit=5" }
)) {
    Test-ReadEndpoint -Name $endpoint.Name -Path $endpoint.Path
}

# Résumé
Write-Host "`n========== RÉSUMÉ ==========" -ForegroundColor Cyan
$Results | Format-Table -AutoSize
$passed = @($Results | Where-Object Result -eq "PASS").Count
$failed = @($Results | Where-Object Result -eq "FAIL").Count
Write-Host "PASS : $passed" -ForegroundColor Green
Write-Host "FAIL : $failed" -ForegroundColor $(if ($failed -gt 0) { "Red" } else { "Green" })
Write-Host "`nAucune donnée existante n'est supprimée par ce script." -ForegroundColor Cyan

if ($failed -gt 0) {
    exit 1
}
exit 0
