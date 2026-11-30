using System.Security.Cryptography;

namespace PERA.API.Services;

// Hash de contraseñas con PBKDF2 (nunca se guarda la contraseña en texto plano)
public static class Contrasenas
{
    private const int Iteraciones = 100_000;

    public static (string Hash, string Sal) Crear(string contrasena)
    {
        var sal = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(contrasena, sal, Iteraciones, HashAlgorithmName.SHA256, 32);
        return (Convert.ToBase64String(hash), Convert.ToBase64String(sal));
    }

    public static bool Verificar(string contrasena, string hashGuardado, string salGuardada)
    {
        var sal = Convert.FromBase64String(salGuardada);
        var esperado = Convert.FromBase64String(hashGuardado);
        var hash = Rfc2898DeriveBytes.Pbkdf2(contrasena, sal, Iteraciones, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(hash, esperado);
    }
}
